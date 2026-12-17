import {test,expect} from '@playwright/test'
async function setup(page,handlers={},admin=true){
 const defaults={
 'POST /auth/login':{token:'session'},'GET /me':{name:'Owner',roles:admin?['ROLE_ADMIN']:['ROLE_USER']},
 'GET /admin/analytics':{timezone:'UTC',currency:'USD',revenue:1250,orders:2,units:3,series:[{date:'2026-11-01',revenue:1250,orders:2}],products:[{id:'a',name:'Apples',units:3}]},'POST /auth/logout':{}
 }
 await page.route('**/api/**',async route=>{
 const req=route.request(),key=req.method()+' '+new URL(req.url()).pathname.slice(4)
 const reply=handlers[key]??defaults[key]
 expect(reply,'Missing fixture for '+key).toBeDefined()
 if(key!=='POST /auth/login')expect(req.headers().authorization).toBe('Bearer session')
 if(typeof reply==='function')await reply(route)
 else await route.fulfill({json:reply})
 })
 await page.goto('/');await page.getByLabel('Email address').fill('owner@example.test');await page.getByLabel('Password').fill('test');await page.getByRole('button',{name:'Sign in'}).click()
}
test('ordinary accounts are denied the workspace',async({page})=>{
 await setup(page,{},false)
 await expect(page.getByRole('heading',{name:'Access denied'})).toBeVisible()
 expect(await page.evaluate(()=>sessionStorage.getItem('admin.access'))).toBeNull()
})
test('analytics format amounts and provide accessible chart values',async({page})=>{
 await setup(page);await expect(page.locator('.metrics')).toContainText('$12.50');await expect(page.locator('.chart-row').last()).toContainText('Apples')
 await page.getByRole('button',{name:'Sign out'}).click();await expect(page.locator('.metrics')).toHaveCount(0)
})
test('product edit preserves fields, sends ordered media IDs and surfaces validation',async({page})=>{
 const product={id:'p',name:'Apples',categoryId:'c',description:'Fruit',price:250,currency:'USD',stock:3,unit:'kg',published:true,images:[{id:'one',url:'/leaf.svg'}],privateNote:'server-only'}
 let attempt=0
 await setup(page,{
 'GET /admin/products':{items:[product],total:1},'GET /admin/products/p':product,'GET /admin/category-options':[{id:'c',name:'Fruit'}],
 'POST /admin/media':{id:'two',url:'/leaf.svg'},
 'PATCH /admin/products/p':async r=>{const b=r.request().postDataJSON();expect(b.imageIds).toEqual(['two','one']);expect(b.privateNote).toBeUndefined();expect(b.published).toBe(false);if(!attempt++){await r.fulfill({status:422,json:{violations:[{propertyPath:'name',message:'Name already used'}]}})}else{Object.assign(product,b);await r.fulfill({json:product})}}
 })
 await page.getByRole('link',{name:'Products',exact:true}).click();await page.getByRole('button',{name:'Edit'}).click();await page.getByRole('checkbox',{name:'Published'}).uncheck()
 await page.getByLabel('Add images').setInputFiles({name:'new.png',mimeType:'image/png',buffer:Buffer.from('fixture')});await expect(page.getByRole('button',{name:'Earlier'})).toHaveCount(2);await page.getByRole('button',{name:'Earlier'}).nth(1).click()
 await page.getByRole('button',{name:'Save changes'}).click();await expect(page.getByText('Name already used')).toBeVisible()
 await page.getByLabel('Product name').fill('Green apples');await page.getByRole('button',{name:'Save changes'}).click();await expect(page.locator('tbody')).toContainText('Draft')
})
test('stale order reloads immutable details and permitted transitions',async({page})=>{
 const order={id:1,number:'EC-1',items:[{id:'x',name:'Purchased apples',quantity:1,amount:700}],total:800,deliveryFee:100,currency:'USD',address:'Recorded address',paymentStatus:'paid',status:'packing',allowedTransitions:['ship'],version:1}
 await setup(page,{'GET /admin/orders':{items:[order],total:1},'GET /admin/orders/1':r=>r.fulfill({json:order}),'POST /admin/orders/1/transitions':r=>{expect(r.request().postDataJSON()).toEqual({transition:'ship',version:1});order.status='shipped';order.allowedTransitions=[];return r.fulfill({status:409,json:{detail:'Conflict'}})}})
 await page.getByRole('link',{name:'Orders'}).click();
 await expect(page.getByRole('cell',{name:'EC-1'})).toBeVisible()
 await page.getByRole('button',{name:'View'}).click()
 await expect(page.getByRole('heading',{name:'EC-1'})).toBeVisible()
 await expect(page.getByText(/emails the customer/)).toBeVisible()
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'ship',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('latest status');await expect(page.getByText('Recorded address')).toBeVisible();await expect(page.getByRole('button',{name:'ship',exact:true})).toHaveCount(0)
})
test('expired session clears protected content on a phone',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page,{'GET /admin/reviews':r=>r.fulfill({status:401,json:{detail:'Expired'}})})
 await page.getByRole('button',{name:'Menu'}).click();await page.getByRole('link',{name:'Reviews'}).click()
 await expect(page.getByRole('heading',{name:'Admin sign in'})).toBeVisible()
 expect(await page.evaluate(()=>sessionStorage.getItem('admin.access'))).toBeNull()
})
test('delivery, payment settings, moderation and page publication use narrow writes',async({page})=>{
 const delivery={id:'d',name:'Local',currency:'USD',fee:200,serviceArea:'North',enabled:true},settings={storeName:'Market',contactEmail:'help@example.test',contactPhone:'123',paymentMethods:['cash'],availablePaymentMethods:[{id:'cash',name:'Cash'},{id:'payme',name:'Payme'}]},review={id:'r',productName:'Apples',author:'Customer',rating:4,comment:'Fresh',status:'pending',allowedDecisions:['approve']},content={id:'f',title:'Returns',slug:'returns',body:'Contact support.',published:false}
 const handlers={}
 for(const [resource,row] of [['delivery',delivery],['reviews',review],['content',content]]){
 handlers['GET /admin/'+resource]={items:[row],total:1};handlers['GET /admin/'+resource+'/'+row.id]=r=>r.fulfill({json:row})
 }
 handlers['PATCH /admin/delivery/d']=r=>{expect(r.request().postDataJSON()).toEqual({name:'Local',currency:'USD',fee:350,serviceArea:'North',enabled:true});return r.fulfill({json:{}})}
 handlers['GET /admin/settings']=settings
 handlers['PATCH /admin/settings']=r=>{expect(r.request().postDataJSON()).toEqual({storeName:'Market',contactEmail:'help@example.test',contactPhone:'123',paymentMethods:['cash','payme']});return r.fulfill({json:{}})}
 handlers['POST /admin/reviews/r/moderation']=r=>{expect(r.request().postDataJSON()).toEqual({decision:'approve'});review.status='approved';return r.fulfill({json:{}})}
 handlers['PATCH /admin/content/f']=r=>{expect(r.request().postDataJSON()).toEqual({slug:'returns',title:'Returns',body:'Contact support.',published:true});return r.fulfill({json:{}})}
 await setup(page,handlers)
 await page.getByRole('link',{name:'Delivery methods'}).click();await page.getByRole('button',{name:'Edit'}).click();await page.getByLabel('Fee (minor units)').fill('350');await page.getByRole('button',{name:'Save changes'}).click();await expect(page.getByText('Changes saved.')).toBeVisible()
 await page.getByRole('link',{name:'Store settings'}).click();await page.getByLabel('Enabled payment methods').selectOption(['cash','payme']);await page.getByRole('button',{name:'Save changes'}).click();await expect(page.getByText('Changes saved.')).toBeVisible()
 await page.getByRole('link',{name:'Reviews'}).click();await page.getByRole('button',{name:'View'}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'approve',exact:true}).click();await expect(page.getByText('approved',{exact:true})).toBeVisible()
 await page.getByRole('link',{name:'Store pages'}).click();await page.getByRole('button',{name:'Edit'}).click();await page.getByRole('checkbox',{name:'Published'}).check();await page.getByRole('button',{name:'Save changes'}).click();await expect(page.getByText('Changes saved.')).toBeVisible()
})

test('Admin reconciles Payme attempts without exposing unavailable actions',async({page})=>{
 const entry={id:42,provider:'payme',providerTransactionId:'abcdefabcdefabcdefabcdef',state:-2,currency:'UZS',amount:26000,reason:5,providerTimeMs:1700000000000,createTimeMs:1700000000001,performTimeMs:1700000000002,cancelTimeMs:1700000000003}
 const order={id:7,number:'EC-7',items:[],payment:'payme',paymentStatus:'refunded',total:26000,deliveryFee:0,currency:'UZS',status:'cancelled',allowedTransitions:[],transactions:[entry,{...entry,id:41,providerTransactionId:'123456789012345678901234',state:-1,performTimeMs:0,reason:4}]}
 await setup(page,{'GET /admin/orders':{items:[order],total:1},'GET /admin/orders/7':order})
 await page.getByRole('link',{name:'Orders'}).click()
 await page.getByRole('button',{name:'View'}).click()
 const history=page.getByRole('region',{name:'Payment transactions'})
 await expect(history.getByRole('article')).toHaveCount(2)
 for(const value of [entry.providerTransactionId,'26000 tiyin (UZS)','Refund (5)','Timeout (4)','Reversed after payment',new Date(entry.performTimeMs).toISOString()])await expect(history).toContainText(value)
 await expect(page.getByRole('button',{name:'pack',exact:true})).toHaveCount(0)
})
