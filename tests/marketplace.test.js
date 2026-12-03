// Test HTTP authorization and input handling without a live database.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const app = require('../server');
test('marketplace permission checks, owner scoping, photo validation and seller-order isolation', async t => {
  process.env.JWT_SECRET='marketplace-test-secret-only-1234567890';
  const id = role => ({buyer:'111111111111111111111111',seller:'222222222222222222222222',admin:'333333333333333333333333'}[role]);
  const listing='444444444444444444444444', other='555555555555555555555555';
  t.mock.method(User,'findById', async value => ({id:value,role:Object.keys({buyer:1,seller:1,admin:1}).find(r=>id(r)===value)}));
  t.mock.method(Product,'findOneAndUpdate', async (query,data) => {
    assert.equal(query.seller,id('seller'));assert.equal(query.active,true);
    return query._id===listing ? new Product({_id:listing,name:'Part',...data}) : null;
  });
  t.mock.method(Order,'find',query=>{
    assert.deepEqual(query,{'items.seller':id('seller')});
    const data=[{id:'order',createdAt:new Date(),status:'pending',buyer:{name:'Customer'},shipping:{name:'Customer'},items:[{seller:id('seller'),name:'Their part',quantity:2,priceAtOrder:50},{seller:other,name:'Other seller part',quantity:3,priceAtOrder:70}]}];
    const chain={select:()=>chain,populate:()=>chain,sort:async()=>data};return chain;
  });
  const server=app.listen(0);await new Promise(resolve=>server.once('listening',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/api';
  const headers=role=>({'content-type':'application/json',authorization:'Bearer '+jwt.sign({id:id(role)},process.env.JWT_SECRET,{algorithm:'HS256'})});
  async function req(route,role,method='GET',body){const response=await fetch(url+route,{method,headers:headers(role),...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,data:await response.json()};}
  try{
    assert.equal((await req('/users','seller')).status,403);
    assert.equal((await req('/users/'+id('buyer'),'buyer','DELETE')).status,403);
    assert.equal((await req('/products','buyer','POST',{})).status,403);
    assert.equal((await req('/products','seller','POST',{uploadImage:'data:image/png;base64,AAAA'})).status,400);
    assert.equal((await req('/products/'+other,'seller','PATCH',{price:100})).status,404);
    assert.equal((await req('/products/'+listing,'seller','PATCH',{price:100,seller:other})).status,200);
    assert.equal((await req('/products/'+other,'seller','DELETE')).status,404);
    const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR4sAAAAASUVORK5CYII=';
    const image=await req('/products/'+listing,'seller','PATCH',{uploadImage:png});
    assert.equal(image.status,200);assert.equal(image.data.hasImage,true);assert.equal(image.data.imageData,undefined);
    const received=await req('/orders/seller','seller');
    assert.equal(received.status,200);assert.equal(received.data[0].items.length,1);assert.equal(received.data[0].totalPrice,100);assert.equal(received.data[0].customer,'Customer');
    assert.equal((await req('/orders/seller','buyer')).status,403);
    assert.equal((await req('/orders','seller','POST',{})).status,403);
    assert.equal((await req('/orders','admin','POST',{})).status,403);
  }finally{server.close();}
});
