const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash = n => new Intl.NumberFormat('en-EG', {style:'currency',currency:'EGP',maximumFractionDigits:2}).format(n);
const categories = ['All','Engine','Brakes','Suspension','Electrical','Body','Other'];
const images = ['placeholder.svg','alternator.jpg','brake-pads.jpg','shocks.jpg'];
function sellerName(p) { return p.seller?.storeName || p.seller?.name || 'SpareHub'; }
function localImage(p) { if(p.hasImage && /^[a-f0-9]{24}$/i.test(p._id)) return '/api/products/'+p._id+'/image'; return /^\/images\/[a-zA-Z0-9._-]+$/.test(p.image || '') ? p.image : '/images/placeholder.svg'; }
function readCart() { try { const raw = JSON.parse(localStorage.getItem('spareshub-cart') || '[]'); return Array.isArray(raw) ? raw.filter(x => x && x._id && Number.isInteger(x.quantity) && x.quantity > 0) : []; } catch { return []; } }
let cart = readCart(), user = null, token = sessionStorage.getItem('spareshub-token'), category = 'All', products = [], filterData = [], adminProducts = [], sellerProducts = [], requestNumber = 0;
let toastTimer, routeNumber=0, returnToCartAfterAuth=false, authMode=false;
function toast(msg) { $('toast').textContent=msg; $('toast').hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').hidden=true,3500); }
async function api(path, options={}) {
  const headers = {'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})};
  const res = await fetch('/api'+path,{...options,headers});
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}
function saveCart(){localStorage.setItem('spareshub-cart',JSON.stringify(cart));$('cart-count').textContent=cart.reduce((sum,p)=>sum+p.quantity,0);}
function addToCart(p, quantity=1) {
  if(user && user.role!=='buyer') return toast('Use a customer account to shop.');
  if (!p.stock) return toast('This part is out of stock.');
  quantity=Math.max(1,Math.floor(Number(quantity)||1));
  const existing=cart.find(x=>x._id===p._id);
  if((existing?.quantity||0)+quantity>Math.min(p.stock,99)) return toast('No more stock available.');
  if(existing) { existing.quantity+=quantity; existing.stock=p.stock; existing.price=p.price; }
  else cart.push({_id:p._id,name:p.name,price:p.price,stock:p.stock,quantity});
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
  $('products').innerHTML=products.length?products.map(p=>'<article class="product-card" data-product="'+esc(p._id)+'"><a class="photo product-link" href="#product/'+esc(p._id)+'" aria-label="View '+esc(p.name)+'"><img src="'+esc(localImage(p))+'" alt="'+esc(p.name)+'" loading="lazy"><span class="tag">'+esc(p.category)+'</span></a><div class="product-body"><span class="stock '+(p.stock?'':'out')+'">'+(p.stock?'● '+p.stock+' in stock':'● Out of stock')+'</span><h3><a class="product-link" href="#product/'+esc(p._id)+'">'+esc(p.name)+'</a></h3><p class="seller-label">Sold by <strong>'+esc(sellerName(p))+'</strong></p><p>'+esc(p.carMake)+' '+esc(p.carModel)+' · '+esc(p.carYear)+'</p><div class="product-bottom"><span class="price">'+cash(p.price)+'</span><div class="card-actions"><a class="ghost" href="#product/'+esc(p._id)+'">Details</a><button class="dark" data-add="'+esc(p._id)+'" '+(p.stock?'':'disabled')+' aria-label="Add '+esc(p.name)+' to cart">+ Cart</button></div></div></div></article>').join(''):'<div class="empty"><h3>No matching parts</h3><p>Try a different brand, model, category or keyword.</p></div>';
  }catch(err){if(sequence!==requestNumber)return;$('result-count').textContent='';$('products').innerHTML='<div class="empty"><h3>Catalog unavailable</h3><p>'+esc(err.message)+'</p><button class="ghost" id="retry-catalog">Retry</button></div>';$('retry-catalog').onclick=loadProducts;}
}
function navigate(hash){if(location.hash===hash)renderRoute();else location.hash=hash;}
function showPage(name){document.querySelectorAll('[data-page]').forEach(page=>page.hidden=page.dataset.page!==name);}
async function showDetail(id,sequence){
  const box=$('product-detail');box.innerHTML='<div class="empty"><h2>Loading product…</h2></div>';
  try{
    if(!/^[a-f0-9]{24}$/i.test(id))throw new Error('Product not found.');
    const p=await api('/products/'+id);if(sequence!==routeNumber)return;
    box.innerHTML='<article class="detail-layout"><div class="detail-photo"><span class="tag">'+esc(p.category)+'</span><img src="'+esc(localImage(p))+'" alt="'+esc(p.name)+'"></div><div class="detail-info"><h1>'+esc(p.name)+'</h1><p class="seller-label">Sold by <strong>'+esc(sellerName(p))+'</strong></p><p class="detail-fit">'+esc(p.carMake)+' '+esc(p.carModel)+' · '+esc(p.carYear)+'</p><div class="detail-price">'+cash(p.price)+'</div><span class="stock '+(p.stock?'':'out')+'">'+(p.stock?'● '+p.stock+' in stock':'● Out of stock')+'</span><div class="detail-description"><h2>About this part</h2><p>'+esc(p.description)+'</p></div><div class="detail-specs"><div><small>Car brand</small><strong>'+esc(p.carMake)+'</strong></div><div><small>Car model</small><strong>'+esc(p.carModel)+'</strong></div><div><small>Model year</small><strong>'+esc(p.carYear)+'</strong></div></div><div class="detail-purchase"><label>Quantity<input id="detail-quantity" type="number" min="1" max="'+Math.max(1,Math.min(p.stock,99))+'" value="1" '+(p.stock?'':'disabled')+'></label><button id="detail-add" class="btn primary" '+(p.stock?'':'disabled')+'>Add to cart →</button></div><p class="detail-note">✓ Cash on delivery &nbsp; · &nbsp; ✓ Vehicle-based compatibility</p></div></article>';
    $('detail-add').onclick=()=>addToCart(p,$('detail-quantity').value);
  }catch(err){if(sequence===routeNumber)box.innerHTML='<div class="empty"><h2>Product unavailable</h2><p>'+esc(err.message)+'</p><a class="btn ghost" href="#catalog">Browse catalog</a></div>';}
}
function renderAccount(){
  const box=$('account-content');
  if(user){
    box.innerHTML='<div class="eyebrow small">'+esc(user.role==='buyer'?'CUSTOMER ACCOUNT':user.role.toUpperCase()+' ACCOUNT')+'</div><h2>'+esc(user.storeName||user.name)+'</h2><p class="account-email">'+esc(user.email)+'</p><div class="account-actions">'+(user.role==='admin'?'<a class="btn primary" href="#admin">Admin dashboard →</a>':user.role==='seller'?'<a class="btn primary" href="#seller">Seller dashboard →</a>':'<a class="btn primary" href="#orders">My orders →</a>')+'<button class="ghost danger" id="sign-out">Sign out</button></div>';
    $('sign-out').onclick=()=>{user=null;token=null;sessionStorage.removeItem('spareshub-token');updateAccount();authMode=false;returnToCartAfterAuth=false;renderAccount();toast('Signed out');};
    return;
  }
  const register=authMode;
  box.innerHTML='<div class="eyebrow small">YOUR ACCOUNT</div><h2>'+(register?'Create account':'Sign in')+'</h2><p class="account-email">'+(register?'Join SpareHub as a customer or seller.':'Sign in to your SpareHub account.')+'</p><form class="form-grid" id="auth-form">'+(register?'<label>Full name<input name="name" required maxlength="80" autocomplete="name"></label><label>Account type<select name="role" id="register-role"><option value="buyer">Customer — buy spare parts</option><option value="seller">Seller — list and sell spare parts</option></select></label><label id="store-label" hidden>Store name<input name="storeName" maxlength="80" placeholder="Your shop name"></label>':'')+'<label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" required minlength="'+(register?8:1)+'" autocomplete="'+(register?'new-password':'current-password')+'"></label><p class="error" id="form-error" role="alert"></p><button type="submit" class="btn primary">'+(register?'Create account':'Sign in')+'</button></form><p class="account-switch">'+(register?'Already registered?':'New to SpareHub?')+' <button class="link-btn" id="auth-switch">'+(register?'Sign in':'Create an account')+'</button></p>';
  if(register)$('register-role').onchange=()=>{
    const seller=$('register-role').value==='seller';
    $('store-label').hidden=!seller;
    const input=$('auth-form').elements.storeName;input.required=seller;input.disabled=!seller;
  };
  if(register)$('register-role').onchange();
  $('auth-switch').onclick=()=>{authMode=!authMode;renderAccount();};
  bindForm('auth-form',async data=>{const result=await api('/auth/'+(register?'register':'login'),{method:'POST',body:JSON.stringify(data)});token=result.token;user=result.user;sessionStorage.setItem('spareshub-token',token);updateAccount();toast('Welcome, '+user.name+'!');const cartNext=returnToCartAfterAuth;returnToCartAfterAuth=false;authMode=false;navigate('#home');if(cartNext&&user.role==='buyer')showCart();});
}
function showAuth(register=false,returnToCart=false){authMode=register;returnToCartAfterAuth=returnToCart;closeModal();navigate('#account');}
function updateAccount(){
  $('account-btn').textContent=user?'My account':'Sign in';
  $('cart-btn').hidden=!!user && user.role!=='buyer';
  document.body.classList.toggle('management-account',!!user && user.role!=='buyer');
  if(user?.role!=='buyer')$('order-list').textContent='';
  if(user?.role!=='admin'){$('admin-orders').textContent='';$('admin-products').textContent='';$('admin-users').textContent='';}
  if(user?.role!=='seller'){$('seller-products').textContent='';$('seller-orders').textContent='';}
}
function renderRoute(){
  const sequence=++routeNumber,hash=location.hash||'#home';
  if(hash.startsWith('#product/')){showPage('product');window.scrollTo(0,0);showDetail(hash.slice(9),sequence);return;}
  if(hash==='#account'){showPage('account');renderAccount();window.scrollTo(0,0);return;}
  if(['#orders','#admin','#seller'].includes(hash)){
    if(!user){showAuth();return;}
    const expected={'#orders':'buyer','#admin':'admin','#seller':'seller'}[hash];
    if(user.role!==expected){navigate('#account');return;}
    showPage(hash.slice(1));window.scrollTo(0,0);if(expected==='admin')loadAdmin();else if(expected==='seller')loadSeller();else loadOrders();return;
  }
  showPage('home');if(hash==='#catalog')$('catalog').scrollIntoView();else window.scrollTo(0,0);
}
function showCart(){
  if(user && user.role!=='buyer')return toast('Use a customer account to shop.');
  if(!cart.length){openModal('Your cart','<div class="empty"><h3>Your cart is empty</h3><p>Add parts from the catalog.</p></div>');return;}
  const rows=cart.map(p=>'<div class="cart-line"><div><strong>'+esc(p.name)+'</strong><p>'+cash(p.price)+'</p></div><label>Qty<input type="number" min="1" max="'+Math.min(p.stock||99,99)+'" value="'+p.quantity+'" data-qty="'+esc(p._id)+'"></label><button class="ghost danger" data-remove="'+esc(p._id)+'">Remove</button></div>').join('');
  openModal('Your cart',rows+'<div class="cart-summary"><span>Estimated total</span><span>'+cash(cart.reduce((sum,p)=>sum+p.price*p.quantity,0))+'</span></div><button class="btn primary" id="checkout">Proceed to checkout →</button>');
  document.querySelectorAll('[data-qty]').forEach(input=>input.onchange=()=>{const p=cart.find(x=>x._id===input.dataset.qty);p.quantity=Math.max(1,Math.min(p.stock||99,99,Math.floor(Number(input.value)||1)));saveCart();showCart();});
  document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart=cart.filter(p=>p._id!==b.dataset.remove);saveCart();showCart();});
  $('checkout').onclick=()=>user?showCheckout():showAuth(false,true);
}
function showCheckout(){if(user?.role!=='buyer')return;openModal('Delivery details','<form class="form-grid" id="checkout-form"><label>Name<input name="name" required maxlength="100" value="'+esc(user.name)+'"></label><label>Phone<input name="phone" type="tel" required maxlength="30"></label><label>Delivery address<textarea name="address" required maxlength="250" rows="3"></textarea></label><p>Payment method: cash on delivery. The final price is calculated by the server using current catalog prices.</p><p class="error" id="form-error" role="alert"></p><button type="submit" class="btn primary">Place order</button></form>');
  bindForm('checkout-form',async shipping=>{const order=await api('/orders',{method:'POST',body:JSON.stringify({shipping,items:cart.map(p=>({product:p._id,quantity:p.quantity}))})});cart=[];saveCart();closeModal();toast('Order placed · '+cash(order.totalPrice));await Promise.all([loadProducts(),loadOrders()]);location.hash='orders';});
}
const statusTransitions={pending:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered'],delivered:[],cancelled:[]};
function orderHTML(o,admin=false){const options=(statusTransitions[o.status]||[]).map(s=>'<option>'+s+'</option>').join('');return '<article class="order-card"><header><div><strong>Order #'+esc(o._id.slice(-8).toUpperCase())+'</strong><p>'+esc(new Date(o.createdAt).toLocaleString())+(admin?' · '+esc(o.buyer?.name||'Customer'):'')+'</p></div><span class="status">'+esc(o.status)+'</span></header><ul>'+o.items.map(i=>'<li>'+esc(i.name)+' × '+i.quantity+' — '+cash(i.priceAtOrder*i.quantity)+'</li>').join('')+'</ul><strong>Total: '+cash(o.totalPrice)+'</strong><p>Delivery: '+esc(o.shipping?.address)+'</p>'+(admin&&options?'<label>Update status<select data-status="'+esc(o._id)+'"><option value="">Choose status</option>'+options+'</select></label>':!admin&&o.status==='pending'?'<button class="ghost danger" data-cancel="'+esc(o._id)+'">Cancel order</button>':'')+'</article>';}
async function loadOrders(){if(user?.role!=='buyer')return;try{const own=await api('/orders');$('order-list').innerHTML=own.length?own.map(o=>orderHTML(o)).join(''):'<p>No orders yet.</p>';}catch(err){$('order-list').textContent=err.message;}}
function inventoryTable(parts,admin=false){
  return parts.length?'<table><thead><tr><th>Part</th>'+(admin?'<th>Seller</th>':'')+'<th>Price</th><th>Stock</th><th>Active</th><th>Actions</th></tr></thead><tbody>'+parts.map(p=>'<tr><td>'+esc(p.name)+'</td>'+(admin?'<td>'+esc(sellerName(p))+'</td>':'')+'<td>'+cash(p.price)+'</td><td>'+p.stock+'</td><td>'+(p.active?'Yes':'No')+'</td><td>'+(p.active||admin?'<button class="ghost" data-edit="'+esc(p._id)+'">Edit</button> ':'')+(p.active?'<button class="ghost danger" data-delete="'+esc(p._id)+'">Remove</button>':'')+'</td></tr>').join('')+'</tbody></table>':'<p>No products yet.</p>';
}
async function loadAdmin(){if(user?.role!=='admin')return;try{
  const [parts,orders,users]=await Promise.all([api('/products/admin'),api('/orders'),api('/users')]);
  if(user?.role!=='admin')return;
  adminProducts=parts;$('admin-products').innerHTML=inventoryTable(parts,true);
  $('admin-orders').innerHTML=orders.length?orders.map(o=>orderHTML(o,true)).join(''):'<p>No customer orders yet.</p>';
  $('admin-users').innerHTML=users.length?'<table><thead><tr><th>Name</th><th>Email</th><th>Account type</th><th>Store</th><th>Actions</th></tr></thead><tbody>'+users.map(u=>'<tr><td>'+esc(u.name)+'</td><td>'+esc(u.email)+'</td><td>'+esc(u.role==='buyer'?'Customer':'Seller')+'</td><td>'+esc(u.storeName||'—')+'</td><td><button class="ghost danger" data-remove-user="'+esc(u._id)+'" data-role="'+esc(u.role)+'">Remove account</button></td></tr>').join('')+'</tbody></table>':'<p>No customer or seller accounts yet.</p>';
}catch(err){$('admin-products').textContent=err.message;$('admin-users').textContent=err.message;}}
async function loadSeller(){if(user?.role!=='seller')return;try{
  const [parts,orders]=await Promise.all([api('/products/mine'),api('/orders/seller')]);
  if(user?.role!=='seller')return;
  sellerProducts=parts;$('seller-name').textContent=user.storeName||user.name;$('seller-products').innerHTML=inventoryTable(parts);
  $('seller-orders').innerHTML=orders.length?orders.map(o=>'<article class="order-card"><header><div><strong>Order #'+esc(o._id.slice(-8).toUpperCase())+'</strong><p>'+esc(new Date(o.createdAt).toLocaleString())+' · Customer: '+esc(o.customer)+'</p></div><span class="status">'+esc(o.status)+'</span></header><ul>'+o.items.map(i=>'<li>'+esc(i.name)+' × '+i.quantity+' — '+cash(i.priceAtOrder*i.quantity)+'</li>').join('')+'</ul><strong>Your items total: '+cash(o.totalPrice)+'</strong></article>').join(''):'<p>No orders for your listings yet.</p>';
}catch(err){$('seller-products').textContent=err.message;$('seller-orders').textContent=err.message;}}
function refreshManagement(){return Promise.all([loadProducts(),loadFilters(),loadAdmin(),loadSeller()]);}
function readImage(file){return new Promise((resolve,reject)=>{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1048576)return reject(new Error('Choose a JPG, PNG or WebP image up to 1 MB.'));const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read photo.'));reader.readAsDataURL(file);});}
function productForm(p={}){const input=(label,name,type='text',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(p[name]??'')+'" required '+extra+'></label>';
  openModal(p._id?'Edit product':'Add product','<form class="form-grid" id="product-form">'+input('Part name','name')+'<label>Description<textarea name="description" required rows="3">'+esc(p.description)+'</textarea></label><label>Category<select name="category">'+categories.slice(1).map(c=>'<option '+(p.category===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><div class="form-pair">'+input('Car brand','carMake')+input('Car model','carModel')+input('Car year','carYear','number','min="1980" max="2100"')+input('Price (EGP)','price','number','min="0" step="0.01"')+input('Stock','stock','number','min="0" step="1"')+'</div><label>Catalog image (or upload your own)<select name="image">'+images.map(i=>'<option value="/images/'+i+'" '+(p.image==='/images/'+i?'selected':'')+'>'+i+'</option>').join('')+'</select></label><label>Upload a product photo<input type="file" name="photo" id="product-photo" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG or WebP · max 1 MB. Leave blank to keep the current image.</small></label><img id="upload-preview" class="upload-preview" src="'+esc(localImage(p))+'" alt="Product image preview"><p class="error" id="form-error" role="alert"></p><button class="btn primary">Save product</button></form>');
  $('product-form').elements.image.onchange=e=>{if(!$('product-photo').files.length&&!p.hasImage)$('upload-preview').src=e.target.value;};
  $('product-photo').onchange=async()=>{const file=$('product-photo').files[0];if(file)try{$('upload-preview').src=await readImage(file);errorText('');}catch(err){errorText(err.message);}};
  bindForm('product-form',async data=>{const file=data.photo;delete data.photo;if(file?.size){data.uploadImage=await readImage(file);delete data.image;}else if(p.hasImage){delete data.image;}for(const k of ['price','stock','carYear'])data[k]=Number(data[k]);await api('/products'+(p._id?'/'+p._id:''),{method:p._id?'PATCH':'POST',body:JSON.stringify(data)});closeModal();toast('Product saved');await refreshManagement();});
}
$('categories').onclick=e=>{const b=e.target.closest('[data-category]');if(b){category=b.dataset.category;chips();loadProducts();}};
$('make').onchange=updateModels;
$('vehicle-form').onsubmit=e=>{e.preventDefault();loadProducts();location.hash='catalog';};
let searchTimer;$('search').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(loadProducts,250);};
$('sort').onchange=loadProducts;
$('clear-filters').onclick=()=>{category='All';$('make').value='';updateModels();$('model').value='';$('search').value='';$('sort').value='newest';chips();loadProducts();};
$('products').onclick=e=>{const b=e.target.closest('[data-add]');if(b){const part=products.find(p=>p._id===b.dataset.add);if(part)addToCart(part);return;}if(e.target.closest('a,button,input'))return;const card=e.target.closest('[data-product]');if(card)navigate('#product/'+card.dataset.product);};
$('cart-btn').onclick=showCart;$('close-modal').onclick=closeModal;
$('account-btn').onclick=()=>{if(user)navigate('#account');else{showAuth();}};
$('refresh-orders').onclick=loadOrders;$('new-product').onclick=()=>productForm();$('seller-new-product').onclick=()=>productForm();
$('order-list').onclick=async e=>{const id=e.target.dataset.cancel;if(!id||!confirm('Cancel this order?'))return;try{await api('/orders/'+id,{method:'DELETE'});toast('Order cancelled');loadOrders();loadProducts();}catch(err){toast(err.message);}};
async function inventoryAction(e,parts){const b=e.target.closest('button');if(!b)return;if(b.dataset.edit)productForm(parts.find(p=>p._id===b.dataset.edit));if(b.dataset.delete&&confirm('Remove this part from the catalog?'))try{await api('/products/'+b.dataset.delete,{method:'DELETE'});toast('Product removed');await refreshManagement();}catch(err){toast(err.message);}}
$('admin-products').onclick=e=>inventoryAction(e,adminProducts);
$('seller-products').onclick=e=>inventoryAction(e,sellerProducts);
$('admin-users').onclick=async e=>{const b=e.target.closest('[data-remove-user]');if(!b||!confirm(b.dataset.role==='seller'?'Remove this seller and hide all their listings? Past orders will remain.':'Remove this customer account? Past orders will remain.'))return;try{await api('/users/'+b.dataset.removeUser,{method:'DELETE'});toast('Account removed');await refreshManagement();}catch(err){toast(err.message);}};
$('admin-orders').onchange=async e=>{const id=e.target.dataset.status;if(!id||!e.target.value)return;try{await api('/orders/'+id,{method:'PATCH',body:JSON.stringify({status:e.target.value})});toast('Order updated');await Promise.all([loadAdmin(),loadOrders(),loadProducts()]);}catch(err){toast(err.message);loadAdmin();}};
(async()=>{saveCart();chips();loadFilters();loadProducts();if(token)try{user=(await api('/auth/me')).user;}catch{token=null;sessionStorage.removeItem('spareshub-token');}updateAccount();window.addEventListener('hashchange',renderRoute);renderRoute();})();
