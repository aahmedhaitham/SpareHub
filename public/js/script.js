const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash = n => new Intl.NumberFormat('en-EG', {style:'currency',currency:'EGP',maximumFractionDigits:2}).format(n);
const categories = ['All','Engine','Brakes','Suspension','Electrical','Body','Other'];
const images = ['placeholder.svg','alternator.jpg','brake-pads.jpg','shocks.jpg'];
function localImage(p) { return /^\/images\/[a-zA-Z0-9._-]+$/.test(p.image || '') ? p.image : '/images/placeholder.svg'; }
function readCart() { try { const raw = JSON.parse(localStorage.getItem('spareshub-cart') || '[]'); return Array.isArray(raw) ? raw.filter(x => x && x._id && Number.isInteger(x.quantity) && x.quantity > 0) : []; } catch { return []; } }
let cart = readCart(), user = null, token = sessionStorage.getItem('spareshub-token'), category = 'All', products = [], filterData = [], adminProducts = [], requestNumber = 0;
let toastTimer;
function toast(msg) { $('toast').textContent=msg; $('toast').hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').hidden=true,3500); }
async function api(path, options={}) {
  const headers = {'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})};
  const res = await fetch('/api'+path,{...options,headers});
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}
function saveCart(){localStorage.setItem('spareshub-cart',JSON.stringify(cart));$('cart-count').textContent=cart.reduce((sum,p)=>sum+p.quantity,0);}
function addToCart(p) {
  if (!p.stock) return toast('This part is out of stock.');
  const existing=cart.find(x=>x._id===p._id);
  if(existing && existing.quantity>=p.stock) return toast('No more stock available.');
  if(existing) { existing.quantity++; existing.stock=p.stock; existing.price=p.price; }
  else cart.push({_id:p._id,name:p.name,price:p.price,stock:p.stock,quantity:1});
  saveCart(); toast(p.name+' added to cart.');
}
function openModal(title,html){$('modal-title').textContent=title;$('modal-body').innerHTML=html;if(!$('modal').open)$('modal').showModal();}
function closeModal(){if($('modal').open)$('modal').close();}
function errorText(message){const el=$('form-error');if(el)el.textContent=message;}
function bindForm(id,callback){$(id).addEventListener('submit',async e=>{e.preventDefault();const button=e.submitter; if(button)button.disabled=true; errorText('');try{await callback(Object.fromEntries(new FormData(e.target)));}catch(err){errorText(err.message);}finally{if(button)button.disabled=false;}});}
function chips(){ $('categories').innerHTML=categories.map(c=>'<button class="chip '+(c===category?'active':'')+'" aria-pressed="'+(c===category)+'" data-category="'+c+'">'+c+'</button>').join('');}
function setOptions(el,values,label){const old=el.value;el.innerHTML='<option value="">'+label+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');if(values.includes(old))el.value=old;}
async function loadFilters(){try{filterData=await api('/products/filters');setOptions($('make'),[...new Set(filterData.map(p=>p.carMake))].sort(),'All brands');updateModels();}catch(err){toast(err.message);}}
function updateModels(){setOptions($('model'),[...new Set(filterData.filter(p=>!$('make').value||p.carMake===$('make').value).map(p=>p.carModel))].sort(),'All models');}
async function loadProducts(){
  const sequence=++requestNumber;const params=new URLSearchParams({q:$('search').value,carMake:$('make').value,carModel:$('model').value,sort:$('sort').value});
  if(category!=='All')params.set('category',category);
  $('products').innerHTML='<p>Loading catalog…</p>';
  try { const result=await api('/products?'+params);if(sequence!==requestNumber)return;products=result;$('result-count').textContent=products.length+' part'+(products.length===1?'':'s');
  $('products').innerHTML=products.length?products.map(p=>'<article class="product-card"><div class="photo"><img src="'+esc(localImage(p))+'" alt="'+esc(p.name)+'" loading="lazy"><span class="tag">'+esc(p.category)+'</span></div><div class="product-body"><span class="stock '+(p.stock?'':'out')+'">'+(p.stock?'● '+p.stock+' in stock':'● Out of stock')+'</span><h3>'+esc(p.name)+'</h3><p>'+esc(p.carMake)+' '+esc(p.carModel)+' · '+esc(p.carYear)+'</p><div class="product-bottom"><span class="price">'+cash(p.price)+'</span><div class="card-actions"><button class="ghost" data-detail="'+esc(p._id)+'">Details</button><button class="dark" data-add="'+esc(p._id)+'" '+(p.stock?'':'disabled')+' aria-label="Add '+esc(p.name)+' to cart">+ Cart</button></div></div></div></article>').join(''):'<div class="empty"><h3>No matching parts</h3><p>Try a different brand, model, category or keyword.</p></div>';
  }catch(err){if(sequence!==requestNumber)return;$('result-count').textContent='';$('products').innerHTML='<div class="empty"><h3>Catalog unavailable</h3><p>'+esc(err.message)+'</p><button class="ghost" id="retry-catalog">Retry</button></div>';$('retry-catalog').onclick=loadProducts;}
}
async function showDetail(id){try{const p=await api('/products/'+id);openModal(p.name,'<img class="detail-img" src="'+esc(localImage(p))+'" alt="'+esc(p.name)+'"><div class="detail-text"><p>'+esc(p.category)+' · '+esc(p.carMake)+' '+esc(p.carModel)+' · '+esc(p.carYear)+'</p><h3>'+cash(p.price)+'</h3><p>'+esc(p.description)+'</p><p class="stock">'+p.stock+' in stock</p></div><button id="detail-add" class="btn primary" '+(p.stock?'':'disabled')+'>Add to cart</button>');$('detail-add').onclick=()=>addToCart(p);}catch(err){toast(err.message);}}
function showAuth(register=false,returnToCart=false){
  openModal(register?'Create account':'Sign in','<form class="form-grid" id="auth-form">'+(register?'<label>Full name<input name="name" required maxlength="80" autocomplete="name"></label>':'')+'<label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" required minlength="'+(register?8:1)+'" autocomplete="'+(register?'new-password':'current-password')+'"></label><p class="error" id="form-error" role="alert"></p><button type="submit" class="btn primary">'+(register?'Create account':'Sign in')+'</button></form><p style="margin-top:14px">'+(register?'Already registered?':'New to SpareHub?')+' <button class="link-btn" id="auth-switch">'+(register?'Sign in':'Create an account')+'</button></p>');
  $('auth-switch').onclick=()=>showAuth(!register,returnToCart);
  bindForm('auth-form',async data=>{const result=await api('/auth/'+(register?'register':'login'),{method:'POST',body:JSON.stringify(data)});token=result.token;user=result.user;sessionStorage.setItem('spareshub-token',token);updateAccount();closeModal();toast('Welcome, '+user.name+'!');if(returnToCart)showCart();});
}
function updateAccount(){
  $('account-btn').textContent=user?'Sign out':'Sign in';
  $('orders-link').hidden=!user;$('orders').hidden=!user;
  const isAdmin=user?.role==='admin';$('admin-link').hidden=!isAdmin;$('admin').hidden=!isAdmin;
  if(user)loadOrders();else $('order-list').textContent='';
  if(isAdmin)loadAdmin();else{$('admin-orders').textContent='';$('admin-products').textContent='';}
}
function showCart(){
  if(!cart.length){openModal('Your cart','<div class="empty"><h3>Your cart is empty</h3><p>Add parts from the catalog.</p></div>');return;}
  const rows=cart.map(p=>'<div class="cart-line"><div><strong>'+esc(p.name)+'</strong><p>'+cash(p.price)+'</p></div><label>Qty<input type="number" min="1" max="'+Math.min(p.stock||99,99)+'" value="'+p.quantity+'" data-qty="'+esc(p._id)+'"></label><button class="ghost danger" data-remove="'+esc(p._id)+'">Remove</button></div>').join('');
  openModal('Your cart',rows+'<div class="cart-summary"><span>Estimated total</span><span>'+cash(cart.reduce((sum,p)=>sum+p.price*p.quantity,0))+'</span></div><button class="btn primary" id="checkout">Proceed to checkout →</button>');
  document.querySelectorAll('[data-qty]').forEach(input=>input.onchange=()=>{const p=cart.find(x=>x._id===input.dataset.qty);p.quantity=Math.max(1,Math.min(p.stock||99,99,Math.floor(Number(input.value)||1)));saveCart();showCart();});
  document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart=cart.filter(p=>p._id!==b.dataset.remove);saveCart();showCart();});
  $('checkout').onclick=()=>user?showCheckout():showAuth(false,true);
}
function showCheckout(){openModal('Delivery details','<form class="form-grid" id="checkout-form"><label>Name<input name="name" required maxlength="100" value="'+esc(user.name)+'"></label><label>Phone<input name="phone" type="tel" required maxlength="30"></label><label>Delivery address<textarea name="address" required maxlength="250" rows="3"></textarea></label><p>Payment method: cash on delivery. The final price is calculated by the server using current catalog prices.</p><p class="error" id="form-error" role="alert"></p><button type="submit" class="btn primary">Place order</button></form>');
  bindForm('checkout-form',async shipping=>{const order=await api('/orders',{method:'POST',body:JSON.stringify({shipping,items:cart.map(p=>({product:p._id,quantity:p.quantity}))})});cart=[];saveCart();closeModal();toast('Order placed · '+cash(order.totalPrice));await Promise.all([loadProducts(),loadOrders()]);if(user.role==='admin')loadAdmin();location.hash='orders';});
}
const statusTransitions={pending:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered'],delivered:[],cancelled:[]};
function orderHTML(o,admin=false){const options=(statusTransitions[o.status]||[]).map(s=>'<option>'+s+'</option>').join('');return '<article class="order-card"><header><div><strong>Order #'+esc(o._id.slice(-8).toUpperCase())+'</strong><p>'+esc(new Date(o.createdAt).toLocaleString())+(admin?' · '+esc(o.buyer?.name||'Customer'):'')+'</p></div><span class="status">'+esc(o.status)+'</span></header><ul>'+o.items.map(i=>'<li>'+esc(i.name)+' × '+i.quantity+' — '+cash(i.priceAtOrder*i.quantity)+'</li>').join('')+'</ul><strong>Total: '+cash(o.totalPrice)+'</strong><p>Delivery: '+esc(o.shipping?.address)+'</p>'+(admin&&options?'<label>Update status<select data-status="'+esc(o._id)+'"><option value="">Choose status</option>'+options+'</select></label>':!admin&&o.status==='pending'?'<button class="ghost danger" data-cancel="'+esc(o._id)+'">Cancel order</button>':'')+'</article>';}
async function loadOrders(){if(!user)return;try{const orders=await api('/orders');const own=user.role==='admin'?orders.filter(o=>o.buyer?._id===user.id):orders;$('order-list').innerHTML=own.length?own.map(o=>orderHTML(o)).join(''):'<p>No orders yet.</p>';}catch(err){$('order-list').textContent=err.message;}}
async function loadAdmin(){if(user?.role!=='admin')return;try{const [parts,orders]=await Promise.all([api('/products/admin'),api('/orders')]);adminProducts=parts;$('admin-products').innerHTML='<table><thead><tr><th>Part</th><th>Price</th><th>Stock</th><th>Active</th><th>Actions</th></tr></thead><tbody>'+parts.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+cash(p.price)+'</td><td>'+p.stock+'</td><td>'+(p.active?'Yes':'No')+'</td><td><button class="ghost" data-edit="'+esc(p._id)+'">Edit</button> '+(p.active?'<button class="ghost danger" data-delete="'+esc(p._id)+'">Remove</button>':'')+'</td></tr>').join('')+'</tbody></table>';$('admin-orders').innerHTML=orders.length?orders.map(o=>orderHTML(o,true)).join(''):'<p>No customer orders yet.</p>';}catch(err){$('admin-products').textContent=err.message;}}
function productForm(p={}){const input=(label,name,type='text',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(p[name]??'')+'" required '+extra+'></label>';
  openModal(p._id?'Edit product':'Add product','<form class="form-grid" id="product-form">'+input('Part name','name')+'<label>Description<textarea name="description" required rows="3">'+esc(p.description)+'</textarea></label><label>Category<select name="category">'+categories.slice(1).map(c=>'<option '+(p.category===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><div class="form-pair">'+input('Car brand','carMake')+input('Car model','carModel')+input('Car year','carYear','number','min="1980" max="2100"')+input('Price (EGP)','price','number','min="0" step="0.01"')+input('Stock','stock','number','min="0" step="1"')+'</div><label>Product image<select name="image">'+images.map(i=>'<option value="/images/'+i+'" '+(p.image==='/images/'+i?'selected':'')+'>'+i+'</option>').join('')+'</select></label><p class="error" id="form-error" role="alert"></p><button class="btn primary">Save product</button></form>');
  bindForm('product-form',async data=>{for(const k of ['price','stock','carYear'])data[k]=Number(data[k]);await api('/products'+(p._id?'/'+p._id:''),{method:p._id?'PATCH':'POST',body:JSON.stringify(data)});closeModal();toast('Product saved');await Promise.all([loadProducts(),loadAdmin(),loadFilters()]);});
}
$('categories').onclick=e=>{const b=e.target.closest('[data-category]');if(b){category=b.dataset.category;chips();loadProducts();}};
$('make').onchange=updateModels;
$('vehicle-form').onsubmit=e=>{e.preventDefault();loadProducts();location.hash='catalog';};
let searchTimer;$('search').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(loadProducts,250);};
$('sort').onchange=loadProducts;
$('clear-filters').onclick=()=>{category='All';$('make').value='';updateModels();$('model').value='';$('search').value='';$('sort').value='newest';chips();loadProducts();};
$('products').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.detail)showDetail(b.dataset.detail);if(b.dataset.add){const part=products.find(p=>p._id===b.dataset.add);if(part)addToCart(part);}};
$('cart-btn').onclick=showCart;$('close-modal').onclick=closeModal;
$('account-btn').onclick=()=>{if(user){user=null;token=null;sessionStorage.removeItem('spareshub-token');updateAccount();toast('Signed out');}else showAuth();};
$('refresh-orders').onclick=loadOrders;$('new-product').onclick=()=>productForm();
$('order-list').onclick=async e=>{const id=e.target.dataset.cancel;if(!id||!confirm('Cancel this order?'))return;try{await api('/orders/'+id,{method:'DELETE'});toast('Order cancelled');loadOrders();loadProducts();}catch(err){toast(err.message);}};
$('admin-products').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.edit)productForm(adminProducts.find(p=>p._id===b.dataset.edit));if(b.dataset.delete&&confirm('Remove this part from the catalog?'))try{await api('/products/'+b.dataset.delete,{method:'DELETE'});toast('Product removed');await Promise.all([loadProducts(),loadAdmin(),loadFilters()]);}catch(err){toast(err.message);}};
$('admin-orders').onchange=async e=>{const id=e.target.dataset.status;if(!id||!e.target.value)return;try{await api('/orders/'+id,{method:'PATCH',body:JSON.stringify({status:e.target.value})});toast('Order updated');await Promise.all([loadAdmin(),loadOrders(),loadProducts()]);}catch(err){toast(err.message);loadAdmin();}};
(async()=>{saveCart();chips();loadFilters();loadProducts();if(token)try{user=(await api('/auth/me')).user;}catch{token=null;sessionStorage.removeItem('spareshub-token');}updateAccount();})();
