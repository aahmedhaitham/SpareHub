const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
let server, url;
before(async()=>{server=app.listen(0);await new Promise(resolve=>server.once('listening',resolve));url='http://127.0.0.1:'+server.address().port;});
after(()=>server.close());
test('storefront serves new vanilla frontend and assets',async()=>{
  const html=await (await fetch(url)).text();
  assert.match(html,/SpareHub/);
  assert.match(html,/\/js\/script.js/);
  assert.equal((await fetch(url+'/css/style.css')).status,200);
  assert.equal((await fetch(url+'/images/alternator.jpg')).status,200);
});
test('protected product, order and profile APIs require a session',async()=>{
  for(const [method,path] of [['POST','/api/products'],['PATCH','/api/products/123'],['DELETE','/api/products/123'],['GET','/api/products/admin'],['GET','/api/products/mine'],['GET','/api/orders/seller'],['GET','/api/users'],['DELETE','/api/users/123'],['GET','/api/orders'],['POST','/api/orders'],['GET','/api/auth/me']]){
    assert.equal((await fetch(url+path,{method})).status,401);
  }
});
test('invalid registration is rejected before querying database',async()=>{
  const res=await fetch(url+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'A',email:'wrong',password:'123'})});
  assert.equal(res.status,400);
});
test('invalid seller store name is rejected before querying database',async()=>{
  for(const storeName of [undefined,'','   ','x'.repeat(81)]) {
  const res=await fetch(url+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'A',email:'a@example.test',password:'password123',role:'seller',storeName})});
  assert.equal(res.status,400);
  }
});
test('part schema validates stock, year and local image path',()=>{
  const p=new Product({name:'Part',description:'Example',category:'Brakes',price:100,carMake:'Toyota',carModel:'Corolla',carYear:2020,stock:5,image:'/images/brake-pads.jpg'});
  assert.equal(p.validateSync(),undefined);
  p.stock=1.5;p.carYear=1900;p.image='https://example.net/wrong.jpg';
  const e=p.validateSync();for(const k of ['stock','carYear','image'])assert.ok(e.errors[k]);
});
test('user and order schemas enforce required fields',()=>{
  assert.ok(new User({name:'A'}).validateSync().errors.password);
  assert.ok(new Order().validateSync().errors.buyer);
});
test('health does not falsely report disconnected DB as ready',async()=>{
  const res=await fetch(url+'/api/health');assert.equal(res.status,503);assert.equal((await res.json()).database,'disconnected');
});
