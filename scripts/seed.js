require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Product = require('../models/Product');
const User = require('../models/User');
const examples = [
 ['Front brake pad set','Brakes','Toyota','Corolla',2020,1150,20,'brake-pads.jpg','Replacement front brake pads for daily driving.'],
 ['Alternator assembly','Electrical','Hyundai','Elantra',2019,3850,8,'alternator.jpg','Replacement charging-system alternator.'],
 ['Front shock absorber pair','Suspension','Nissan','Sunny',2021,2750,12,'shocks.jpg','Pair of replacement suspension dampers.'],
 ['Engine oil filter','Engine','Toyota','Corolla',2020,260,45,'placeholder.svg','Replacement oil filter for scheduled service.'],
 ['Spark plug set','Engine','Hyundai','Elantra',2019,640,24,'placeholder.svg','Four replacement spark plugs.'],
 ['Rear brake pad set','Brakes','Kia','Cerato',2020,980,18,'brake-pads.jpg','Rear axle replacement brake pad set.'],
 ['Shock absorber pair','Suspension','Kia','Cerato',2020,3150,9,'shocks.jpg','Replacement shock absorber pair.'],
 ['Charging alternator','Electrical','Nissan','Sunny',2021,3450,10,'alternator.jpg','Replacement alternator for charging system.'],
 ['Side mirror housing','Body','Honda','Civic',2022,1450,6,'placeholder.svg','Replacement exterior mirror housing.']
];
async function seed() {
  if (!process.env.MONGO_URI || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12 || process.env.ADMIN_PASSWORD.startsWith('replace-')) throw new Error('Configure MONGO_URI, ADMIN_EMAIL and a 12+ character ADMIN_PASSWORD in .env');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  for (const [name,category,carMake,carModel,carYear,price,stock,image,description] of examples) await Product.updateOne({name,carMake,carModel}, {$setOnInsert:{name,category,carMake,carModel,carYear,price,stock,image:'/images/'+image,description,active:true}}, {upsert:true,runValidators:true});
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({email});
  if (existing && existing.role !== 'admin') throw new Error('Admin email is already used by a customer; choose another email.');
  if (!existing) await User.create({name:'Store administrator',email,password:await bcrypt.hash(process.env.ADMIN_PASSWORD,12),role:'admin'});
  console.log('Demo catalog and administrator ready.');
}
seed().catch(err=>{console.error(err.message); process.exitCode=1;}).finally(()=>mongoose.disconnect());
