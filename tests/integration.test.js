const {test} = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const app = require('../server');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
test('real MongoDB: registration, filtering, authorization, inventory, orders and cancellation', {skip: !process.env.MONGO_TEST_URI}, async()=>{
  process.env.JWT_SECRET='test-only-random-secret-not-for-production-123456789';
  const dbName='spareshub_test_'+Date.now()+'_'+Math.random().toString(16).slice(2);
  await mongoose.connect(process.env.MONGO_TEST_URI,{dbName,serverSelectionTimeoutMS:10000});
  const server=app.listen(0); await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/api';
  async function req(path,method='GET',body,token){
    const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json()};
  }
  try{
    await Promise.all([User.init(),Product.init(),Order.init()]);
    await User.create({name:'Admin',email:'admin@example.test',password:await bcrypt.hash('password123!',10),role:'admin'});
    const admin=(await req('/auth/login','POST',{email:'admin@example.test',password:'password123!'})).data.token;
    assert.ok(admin);
    const reg=await req('/auth/register','POST',{name:'Student',email:'student@example.test',password:'password123!',role:'admin'});
    assert.equal(reg.status,201);assert.equal(reg.data.user.role,'buyer');
    const buyer=reg.data.token;
    const product={name:'Brake set',description:'Demo part',category:'Brakes',carMake:'Toyota',carModel:'Corolla',carYear:2020,price:500,stock:3,image:'/images/brake-pads.jpg'};
    assert.equal((await req('/products','POST',product,buyer)).status,403);
    const created=await req('/products','POST',product,admin);assert.equal(created.status,201);
    const id=created.data._id;
    assert.equal((await req('/products?carMake=Toyota&carModel=Corolla&category=Brakes&q=brake')).data.length,1);
    assert.equal((await req('/products?carMake=Nissan')).data.length,0);
    const shipping={name:'Test buyer',phone:'01000000000',address:'Demo address'};
    const ordered=await req('/orders','POST',{items:[{product:id,quantity:2,priceAtOrder:1}],shipping,totalPrice:1,status:'delivered'},buyer);
    assert.equal(ordered.status,201);assert.equal(ordered.data.totalPrice,1000);assert.equal(ordered.data.status,'pending');
    assert.equal((await Product.findById(id)).stock,1);
    assert.equal((await req('/orders','POST',{items:[{product:id,quantity:2}],shipping},buyer)).status,409);
    assert.equal((await req('/orders','GET',null,buyer)).data.length,1);
    const oid=ordered.data._id;
    assert.equal((await req('/orders/'+oid,'PATCH',{status:'processing'},buyer)).status,403);
    assert.equal((await req('/orders/'+oid,'DELETE',null,buyer)).status,200);
    assert.equal((await Product.findById(id)).stock,3);
    assert.equal((await req('/orders/'+oid,'DELETE',null,buyer)).status,404);
    assert.equal((await req('/products/'+id,'PATCH',{price:600},admin)).status,200);
    assert.equal((await req('/products/'+id,'DELETE',null,admin)).status,200);
    assert.equal((await req('/products/'+id)).status,404);
    assert.equal((await req('/orders/'+oid,'GET',null,buyer)).data.totalPrice,1000);
  }finally{server.close();await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
