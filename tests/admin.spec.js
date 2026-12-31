import {test,expect} from '@playwright/test'
async function setup(page,handlers={},admin=true){
 const defaults={
 'POST /auth/login':{token:'session'},'GET /me':{name:'Owner',roles:admin?['ROLE_ADMIN']:['ROLE_USER']},
 'GET /admin/analytics':{timezone:'UTC',currency:'USD',revenue:1250,grossRevenue:1250,refundedAmount:0,netRevenue:1250,orders:2,units:3,series:[{date:'2026-11-01',revenue:1250,grossRevenue:1250,refundedAmount:0,netRevenue:1250,orders:2}],products:[{id:'a',name:'Apples',units:3}]},'POST /auth/logout':{}
 }
 await page.route('**/api/**',async route=>{
    if (new URL(route.request().url()).pathname === "/api/settings") return route.fulfill({json:{storeName:"Ecobazar",currency:"USD"}});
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
test('overview reports UTC collections and completed refunds, including a refund-only day on mobile', async ({page})=>{
 const day = {date:'2026-11-01',grossRevenue:10000000,refundedAmount:3000000,netRevenue:7000000,orders:1}
 const later = {date:'2026-11-02',grossRevenue:0,refundedAmount:100001,netRevenue:-100001,orders:0}
 const base = {currency:'UZS',timezone:'UTC',orders:1,units:2,products:[]}
 const periods = [
  {...base,...day,series:[day]},
  {...base,orders:0,units:0,...later,series:[later]},
  {...base,grossRevenue:10000000,refundedAmount:0,netRevenue:10000000,series:[{...day,refundedAmount:0,netRevenue:10000000}]},
  {...base,orders:0,units:0,grossRevenue:0,refundedAmount:0,netRevenue:0,series:[]}
 ]
 const queries=[]
 await setup(page,{'GET /admin/analytics':route=>{
  queries.push(new URL(route.request().url()).searchParams)
  return route.fulfill({json:periods.shift()})
 }})
 async function amounts(gross,refunds,net){
  for(const [key,label,value] of [['grossRevenue','Gross revenue',gross],['refundedAmount','Completed refunds',refunds],['netRevenue','Net revenue',net]]){
   const card=page.locator('.metrics [data-metric="'+key+'"]')
   await expect(card).toContainText(label)
   await expect(card.locator('strong')).toHaveText(value)
   await expect(page.locator('.revenue-day [data-metric="'+key+'"] b')).toHaveText(value)
  }
 }
 const apply=page.getByRole('button',{name:'Apply dates'})
 await amounts('UZS 100,000.00','UZS 30,000.00','UZS 70,000.00')
 await expect(page.locator('.revenue-day time')).toHaveAttribute('datetime',day.date)
 await expect(page.locator('.revenue-day time')).toHaveText('Nov 1, 2026')
 await page.setViewportSize({width:360,height:780})
 const fits=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await fits()
 await page.getByLabel('Through').fill(later.date)
 await page.getByLabel('From').fill(later.date)
 await apply.click()
 await amounts('UZS 0.00','UZS 1,000.01','-UZS 1,000.01')
 expect(Object.fromEntries(queries[1])).toEqual({from:later.date,to:later.date})
 await expect(page.locator('.revenue-day .negative i')).toBeVisible()
 await fits()
 await apply.click()
 await amounts('UZS 100,000.00','UZS 0.00','UZS 100,000.00')
 await expect(page.locator('.revenue-day .negative')).toHaveCount(0)
 await apply.click()
 await expect(page.getByText('No activity in this period.')).toBeVisible()
 await expect(page.locator('.metrics [data-metric="netRevenue"] strong')).toHaveText('UZS 0.00')
 await expect(page.locator('.revenue-day')).toHaveCount(0)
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
 const delivery={id:'d',name:'Local',currency:'USD',fee:200,deliveryZoneId:1,enabled:true},settings={storeName:'Market',currency:'USD',storeAddress:'Street',contactEmail:'help@example.test',contactPhone:'123',paymentMethods:['cash'],availablePaymentMethods:[{id:'cash',name:'Cash'},{id:'payme',name:'Payme'}]},review={id:'r',productName:'Apples',author:'Customer',rating:4,comment:'Fresh',status:'pending',allowedDecisions:['approve']},content={id:'f',title:'Returns',slug:'returns',body:'Contact support.',published:false}
 const handlers={}
 for(const [resource,row] of [['delivery',delivery],['reviews',review],['content',content]]){
 handlers['GET /admin/'+resource]={items:[row],total:1};handlers['GET /admin/'+resource+'/'+row.id]=r=>r.fulfill({json:row})
 }
 handlers['PATCH /admin/delivery/d']=r=>{expect(r.request().postDataJSON()).toEqual({name:'Local',currency:'USD',fee:350,deliveryZoneId:1,enabled:true});return r.fulfill({json:{}})}
 handlers['GET /delivery-zones']=[{id:1,name:'North',code:'N'}]
 handlers['GET /admin/settings']=settings
 handlers['PATCH /admin/settings']=r=>{expect(r.request().postDataJSON()).toEqual({storeName:'Market',currency:'USD',storeAddress:'Street',contactEmail:'help@example.test',contactPhone:'123',paymentMethods:['cash','payme']});return r.fulfill({json:{}})}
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

test('ship with tracking and update it in transit',async({page})=>{
 const order={id:5,number:'EC-5',status:'packing',allowedTransitions:['ship'],version:1,items:[],currency:'UZS',total:200,deliveryFee:0}
 await setup(page,{'GET /admin/orders':{items:[order],total:1},'GET /admin/orders/5':r=>r.fulfill({json:order}),
 'POST /admin/orders/5/transitions':r=>{
 const input=r.request().postDataJSON()
 expect(input.transition).toBe(order.version===1?'ship':'tracking')
 expect(input.trackingNumber).toBe(order.version===1?'UZ-15':'UZ-16')
 expect(input.trackingUrl).toBe('https://parcel.example/15')
 Object.assign(order,input,{version:order.version+1,status:'shipped',allowedTransitions:['deliver'],shippedAt:1700000000})
 return r.fulfill({json:order})
 }})
 page.on('dialog',d=>d.accept())
 await page.getByRole('link',{name:'Orders'}).click()
 await page.getByRole('button',{name:'View'}).click()
 await page.getByLabel('Carrier').fill('Courier')
 await page.getByLabel('Tracking number').fill('UZ-15')
 await page.getByLabel('Tracking URL').fill('https://parcel.example/15')
 await page.getByRole('button',{name:'ship',exact:true}).click()
 await expect(page.getByText(/Courier UZ-15/)).toBeVisible()
 await page.getByLabel('Tracking number').fill('UZ-16')
 await page.getByRole('button',{name:'Update tracking'}).click()
 await expect(page.getByText(/Courier UZ-16/)).toBeVisible()
})

test('inspect a return from the queue and record a linked cash refund',async({page})=>{
 const entry={id:4,orderId:5,number:'EC-5',requestedAt:1700000000,status:'approved',items:[{orderItem:6,quantity:1,name:'Pears',reason:'Wrong size'}]}
 const order={id:5,number:'EC-5',status:'delivered',allowedTransitions:[],version:4,items:[],currency:'UZS',total:200,deliveryFee:0,returns:[entry],refunds:[],paid:200,refunded:0,remainingRefundable:200,pendingRefund:0,payment:'cash'}
 await setup(page,{'GET /admin/returns':{items:[entry],total:1},'GET /admin/orders/5':r=>r.fulfill({json:order}),
 'POST /admin/returns/4/transitions':r=>{
 expect(r.request().postDataJSON()).toEqual({transition:'receive',items:[{orderItem:6,conditionStatus:'resellable'}]})
 entry.receivedAt=entry.items[0].restockedAt=1700000010
 entry.status='received'
 return r.fulfill({json:entry})},
 'POST /admin/orders/5/refunds':r=>{
 expect(r.request().headers()['idempotency-key']).toBeTruthy()
 const body=r.request().postDataJSON()
 expect(body).toEqual({amount:100,returnId:4,currency:'UZS',provider:'cod',status:'completed',reason:'Returned'})
 order.refunds.push({...body,id:91,createdAt:1700000020,createdBy:3})
 order.refunded=order.remainingRefundable=100
 return r.fulfill({status:201,json:order.refunds[0]})}})
 page.on('dialog',d=>d.accept())
 await page.getByRole('link',{name:'Returns'}).click()
 await page.getByRole('button',{name:'View'}).click()
 await expect(page).toHaveURL('/#/orders/5')
 await expect(page.getByLabel(/Condition/)).toHaveValue('')
 await page.getByLabel(/Condition/).selectOption('resellable')
 await page.getByRole('button',{name:'Mark received'}).click()
 await expect(page.getByText(/Resellable · restocked/)).toBeVisible()
 await page.getByLabel('Linked return').selectOption('4')
 await page.getByLabel(/Amount/).fill('100')
 await page.getByLabel('Refund status').selectOption('completed')
 await page.getByLabel('Refund reason').fill('Returned')
 await page.getByRole('button',{name:'Record refund'}).click()
 await expect(page.getByText(/Refund #91 · completed/)).toBeVisible()
 await expect(page.getByLabel(/Amount/)).toHaveAttribute('max','100')
})

test('double click and retry the same cash refund after losing a committed response',async({page})=>{
 const order={id:6,number:'EC-6',status:'delivered',items:[],payment:'cash',returns:[{id:4,receivedAt:1,status:'received',items:[]}],refunds:[],currency:'UZS',total:500,deliveryFee:0,paid:500,refunded:0,pendingRefund:0,remainingRefundable:500,allowedTransitions:[]}
 const attempts=[]
 let release
 const dropped=new Promise(resolve=>{release=resolve})
 await setup(page,{
   'GET /admin/orders':{items:[order],total:1},
   'GET /admin/orders/6':route=>route.fulfill({json:order}),
   'POST /admin/orders/6/refunds':async route=>{
     const req=route.request()
     attempts.push({key:req.headers()['idempotency-key'],body:req.postDataJSON()})
     if(attempts.length===1){
       order.refunds.push({...attempts[0].body,id:15,createdBy:3,createdAt:1700000020})
       order.pendingRefund=100
       order.remainingRefundable=400
       await dropped
       return route.abort('connectionreset')
     }
     expect(attempts[1]).toEqual(attempts[0])
     return route.fulfill({status:200,json:order.refunds[0]})
   }
 })
 page.on('dialog',dialog=>dialog.accept())
 await page.getByRole('link',{name:'Orders',exact:true}).click()
 await page.getByRole('button',{name:'View'}).click()
 await page.getByLabel('Amount (tiyin)').fill('100')
 await page.getByLabel('Linked return').selectOption('4')
 await page.getByLabel('Refund reason').fill('One extra')
 const submit=page.getByRole('button',{name:'Record refund'})
 await submit.dblclick()
 await expect(submit).toBeDisabled()
 await expect(page.getByLabel('Amount (tiyin)')).toBeDisabled()
 await expect.poll(()=>attempts.length).toBe(1)
 release()
 await expect(page.getByRole('alert')).toContainText('Refund unconfirmed')
 await page.getByRole('button',{name:'Retry refund'}).click()
 await expect(page.getByText(/Refund #15 · pending/)).toHaveCount(1)
 await expect(page.getByLabel('Amount (tiyin)')).toHaveAttribute('max','400')
 await expect(page.getByLabel('Linked return')).toHaveCount(0)
 expect(attempts[0].key).toMatch(/^[0-9a-f-]{36}$/)
 expect(attempts).toHaveLength(2)
 expect(order.refunds).toHaveLength(1)
})

test('manual refund keeps its key through reload and rotates on edit or cancellation',async({page})=>{
 const order={id:8,number:'EC-8',status:'delivered',items:[],payment:'cash',returns:[],refunds:[],currency:'UZS',total:500,deliveryFee:0,paid:500,refunded:0,pendingRefund:0,remainingRefundable:500,allowedTransitions:[]}
 const keys=[]
 await setup(page,{
   'GET /admin/orders':{items:[order],total:1},
   'GET /admin/orders/8':order,
   'POST /admin/orders/8/refunds':r=>{
     keys.push(r.request().headers()['idempotency-key'])
     if(keys.length===4) return r.fulfill({status:409,json:{detail:'Refund exceeds the remaining paid balance.'}})
     return r.abort('timedout')
   }
 })
 page.on('dialog',d=>d.accept())
 const open=async()=>{
   await page.getByRole('link',{name:'Orders',exact:true}).click()
   await page.getByRole('button',{name:'View'}).click()
 }
 const fill=async()=>{
   await page.getByLabel('Amount (tiyin)').fill('100')
   await page.getByRole('combobox',{name:/Method/}).selectOption('manual')
   await page.getByLabel('Refund reason').fill('Manual transfer')
 }
 const send=async(name='Record refund')=>{
   await page.getByRole('button',{name,exact:true}).click()
   await expect(page.getByRole('alert')).toBeVisible()
 }
 await open()
 await fill()
 await send()
 await page.reload()
 await open()
 await fill()
 await send('Retry refund')
 expect(keys[1]).toBe(keys[0])
 await page.getByLabel('Amount (tiyin)').fill('120')
 await send()
 await page.getByRole('button',{name:'Cancel refund'}).click()
 await fill()
 await send()
 await expect(page.getByRole('alert')).toContainText('remaining paid balance')
 await page.getByRole('button',{name:'Review order'}).click()
 await expect(page.getByRole('alert')).toHaveCount(0)
 expect(keys).toHaveLength(4)
 expect(new Set(keys).size).toBe(3)
})

test('inspect alerts and adjust a pack with a ledger reason',async({page})=>{
 const pack={id:9,sku:'APPLE-500',label:'500 g',productName:'Apple',stockQuantity:1,lowStockThreshold:2}
 await setup(page,{
 'GET /admin/inventory/low-stock':r=>r.fulfill({json:{items:pack.stockQuantity<=2?[pack]:[],total:pack.stockQuantity<=2?1:0}}),
 'POST /admin/variants/9/adjust-stock':r=>{expect(r.request().postDataJSON()).toEqual({quantityDelta:4,reason:'manual_restock'});pack.stockQuantity=5;return r.fulfill({json:pack})},
 'GET /admin/inventory/movements':{items:[{...pack,quantityDelta:4,stockBefore:1,stockAfter:5,reason:'manual_restock'}],total:1}
 })
 await page.getByRole('link',{name:/Inventory/}).click()
 await page.getByRole('button',{name:'Adjust stock'}).click()
 await page.getByLabel('Quantity change').fill('4')
 await page.getByLabel('Reason').selectOption('manual_restock')
 await page.getByRole('button',{name:'Apply change'}).click()
 await expect(page.getByText('No low-stock variants.')).toBeVisible()
 await page.getByRole('button',{name:/Movement history/}).click()
 await expect(page.locator('tbody')).toContainText('1 → 5')
})

test('a dropped stock response reuses the UUID until success, cancellation or a changed intent',async({page})=>{
 const pack={id:9,sku:'APPLE-500',label:'500 g',productName:'Apple',stockQuantity:2,lowStockThreshold:20}
 const keys=[],committed=new Set()
 await setup(page,{
   'GET /admin/inventory/low-stock':{items:[pack],total:1},
   'POST /admin/variants/9/adjust-stock':route=>{
     const req=route.request(),key=req.headers()['idempotency-key']
     keys.push(key)
     if(!committed.has(key)){
       committed.add(key)
       pack.stockQuantity+=req.postDataJSON().quantityDelta
       return route.abort('connectionreset')
     }
     return route.fulfill({json:pack})
   },
 })
 await page.getByRole('link',{name:/Inventory/}).click()
 const open=async()=>{
   await page.getByRole('button',{name:'Adjust stock'}).click()
   await page.getByLabel('Quantity change').fill('4')
   await page.getByLabel('Reason').selectOption('manual_restock')
 }
 const apply=async()=>{
   await page.getByRole('button',{name:'Apply change'}).click()
   await expect(page.getByRole('alert')).toContainText('unconfirmed')
 }
 await open()
 await apply()
 await page.getByRole('button',{name:'Retry adjustment'}).click()
 await expect(page.getByText('APPLE-500 · Current stock: 6')).toBeVisible()
 await expect(page.locator('td.loss')).toHaveText('6')
 expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/)
 expect(keys).toEqual([keys[0],keys[0]])
 await open()
 await apply()
 await page.getByRole('button',{name:'Cancel'}).click()
 await open()
 await apply()
 await page.getByLabel('Quantity change').fill('1')
 await apply()
 await page.getByLabel('Reason').selectOption('inventory_count')
 await apply()
 expect(keys).toHaveLength(6)
 expect(new Set(keys).size).toBe(5)
})

test('promo code management keeps usage read-only and converts UTC dates',async({page})=>{
 const items=[]
 await setup(page,{
 'GET /admin/promo-codes':r=>r.fulfill({json:{items,total:items.length}}),
 'POST /admin/promo-codes':r=>{
 const data=r.request().postDataJSON()
 expect(data).toMatchObject({code:'SAVE',discountValue:10,usageLimit:4,startsAt:Date.UTC(2026,0,1)/1000})
 items.push({...data,id:1,usedCount:2})
 return r.fulfill({json:items[0]})
 },
 'GET /admin/promo-codes/1':r=>r.fulfill({json:items[0]}),
 'PATCH /admin/promo-codes/1':r=>{
 const data=r.request().postDataJSON()
 expect(data.usedCount).toBeUndefined()
 return r.fulfill({json:Object.assign(items[0],data)})
 },
 'DELETE /admin/promo-codes/1':r=>{items[0].isActive=false;return r.fulfill({status:204})}
 })
 await page.getByRole('link',{name:/Promo codes/}).click()
 await page.getByText('New promo code').click()
 await expect(page).toHaveURL('/#/promo-codes/new')
 await page.getByLabel('Code',{exact:true}).fill('SAVE')
 await page.getByLabel('Value (%)').fill('10')
 await page.getByLabel('Global limit').fill('4')
 await page.getByLabel('Starts (UTC)').fill('2026-01-01T00:00')
 await page.getByText('Save promo code').click()
 await expect(page.getByText('2 / 4')).toBeVisible()
 await page.getByText('Edit',{exact:true}).click()
 await expect(page).toHaveURL('/#/promo-codes/1')
 await page.reload()
 await page.getByLabel('Value (%)').fill('20')
 await page.getByText('Save promo code').click()
 await expect(page.getByText('20%')).toBeVisible()
 await page.getByText('Deactivate').click()
 await page.getByText('Activate',{exact:true}).click()
 await expect(page.getByText('Active',{exact:true})).toBeVisible()
})

test('finance can inspect audit diffs and refund but cannot ship orders or manage staff',async({page})=>{
 const row={id:5,number:'ECO-5',items:[],currency:'UZS',deliveryFee:0,total:500,status:'delivered',returns:[],refunds:[],remainingRefundable:500,paid:500,refunded:0,pendingRefund:0,allowedTransitions:['cancel','ship']}
 await setup(page,{
 'GET /me':{roles:['ROLE_FINANCE_MANAGER'],capabilities:{orders:true,payments:true,refunds:true,promos:true,audit:true}},
 'GET /admin/orders':{items:[row],total:1},'GET /admin/orders/5':row,
 'GET /admin/promo-codes':{items:[],total:0},
 'GET /admin/audit-logs':{items:[{id:1,actor:{email:'owner@example.test',roles:['ROLE_ADMIN']},action:'product.price_updated',entityType:'product',entityId:4,createdAt:1700000000,changes:{before:{price:100},after:{price:200}}}],page:1,total:1}
 })
 await page.getByRole('link',{name:'Orders',exact:true}).click()
 await page.getByText('View',{exact:true}).click()
 await expect(page.getByRole('button',{name:'Record refund'})).toBeVisible()
 await expect(page.getByRole('button',{name:'cancel'})).toHaveCount(0)
 await expect(page.getByLabel('Tracking number')).toHaveCount(0)
 await expect(page.getByRole('link',{name:/Staff|Inventory|Products/})).toHaveCount(0)
 await page.getByRole('link',{name:/Audit log/}).click()
 await page.getByText('Before → After').click()
 await expect(page.getByText('100 → 200')).toBeVisible()
 await page.evaluate(()=>location.hash='/staff')
 await expect(page.getByRole('alert')).toContainText('Access denied')
})
test('staff editor protects self and submits only selected roles',async({page})=>{
 const owner={id:1,email:'owner@example.test',roles:['ROLE_ADMIN']}
 await setup(page,{
 'GET /me':owner,
 'GET /admin/staff':{page:1,total:2,items:[owner,{id:2,email:'ops@example.test',roles:['ROLE_ORDER_MANAGER']}]},
 'PATCH /admin/staff/2/roles':r=>{
 expect(r.request().postDataJSON()).toEqual({roles:['ROLE_ORDER_MANAGER','ROLE_FINANCE_MANAGER']})
 return r.fulfill({status:204})
 }
 })
 await page.getByRole('link',{name:/Staff/}).click()
 await expect(page.getByLabel('Super-admin').first()).toBeDisabled()
 await page.getByLabel('Finance').last().check()
 page.once('dialog',d=>d.accept())
 await page.getByText('Save roles').last().click()
 await expect(page.getByRole('status')).toContainText('Saved access')
})

test('a conflicting order requires fresh confirmation with the latest version',async({page})=>{
 const order={id:7,number:'EC-7',items:[],total:800,deliveryFee:100,currency:'USD',status:'pending',allowedTransitions:['cancel'],version:1}
 const writes=[]
 await setup(page,{
  'GET /admin/orders':{items:[order],total:1},
  'GET /admin/orders/7':r=>r.fulfill({json:order}),
  'POST /admin/orders/7/transitions':r=>{
   writes.push(r.request().postDataJSON())
   if(writes.length===1){
    Object.assign(order,{version:2,status:'packing'})
    return r.fulfill({status:409,json:{detail:'Conflict'}})
   }
   Object.assign(order,{version:3,status:'cancelled',allowedTransitions:[]})
   return r.fulfill({json:order})
  }
 })
 await page.getByRole('link',{name:'Orders'}).click()
 await page.getByRole('button',{name:'View'}).click()
 const cancel=page.getByRole('button',{name:'cancel',exact:true})
 page.once('dialog',d=>d.accept())
 await cancel.click()
 await expect(page.getByRole('alert')).toContainText('latest status')
 await expect(page.locator('.pill')).toHaveText('packing')
 expect(writes).toEqual([{transition:'cancel',version:1}])
 page.once('dialog',d=>d.accept())
 await cancel.click()
 await expect(page.locator('.pill')).toHaveText('cancelled')
 expect(writes[1]).toEqual({transition:'cancel',version:2})
})
test('variant drafts survive cancelled navigation and only new packs send stock',async({page})=>{
 const product={id:'p',name:'Apples',categoryId:'c',description:'Fruit',price:250,currency:'USD',stock:3,unit:'kg',published:true,variants:[{id:'v',sku:'APP',label:'kg',isDefault:true,isActive:true,stockQuantity:3}]}
 let body
 await setup(page,{
  'GET /admin/products':{items:[product],total:1},
  'GET /admin/products/p':product,
  'GET /admin/category-options':[{id:'c',name:'Fruit'}],
  'PATCH /admin/products/p':r=>{body=r.request().postDataJSON();return r.fulfill({json:product})}
 })
 await page.getByRole('link',{name:'Products',exact:true}).click()
 await page.getByRole('button',{name:'Edit'}).click()
 await page.getByText('Add variant').click()
 await page.getByLabel('SKU').last().fill(' HALF ')
 await page.getByLabel('Label',{exact:true}).last().fill('500 g')
 await page.getByLabel('Pack stock').fill('9')
 page.once('dialog',d=>d.dismiss())
 await page.getByRole('button',{name:'Cancel'}).click()
 await expect(page.getByLabel('Pack stock')).toHaveValue('9')
 await page.getByRole('button',{name:'Save changes'}).click()
 await expect(page.getByRole('button',{name:'Edit'})).toBeVisible()
 expect(body).not.toHaveProperty('stock')
 expect(body.variants[0]).not.toHaveProperty('stockQuantity')
 expect(body.variants[1]).toMatchObject({sku:'HALF',stockQuantity:9,price:250})
})
test('create a product on mobile with initial stock and remove a staged image',async({page})=>{
 let body
 await setup(page,{
 'GET /admin/products':{items:[],total:0},
 'GET /admin/category-options':[{id:'c',name:'Fruit'}],
 'POST /admin/media':{id:'new',url:'/leaf.svg'},
 'POST /admin/products':r=>{body=r.request().postDataJSON();return r.fulfill({json:{id:'p'}})}
 })
 await page.getByRole('link',{name:'Products',exact:true}).click()
 await page.setViewportSize({width:390,height:844})
 await page.getByRole('button',{name:'Create new'}).click()
 await page.getByLabel('Product name').fill('Apple')
 await page.getByLabel('Category').selectOption('c')
 await page.getByLabel('Description').fill('Fresh')
 await page.getByLabel('Price (minor units)',{exact:true}).fill('100')
 await page.getByLabel('Currency code').fill('USD')
 await page.getByLabel('Stock quantity').fill('8')
 await page.getByLabel('Sales unit').fill('kg')
 await page.getByLabel('Add images').setInputFiles({name:'new.png',mimeType:'image/png',buffer:Buffer.from('fixture')})
 const remove=page.getByRole('button',{name:'Remove',exact:true})
 await expect(remove).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await remove.click()
 await page.getByRole('button',{name:'Save changes'}).click()
 await expect(page.getByRole('button',{name:'Create new'})).toBeVisible()
 expect(body).toMatchObject({categoryId:'c',stock:8,imageIds:[],variants:[{isDefault:true,isActive:true}]})
})

test('admin creates an active delivery zone and assigns it with the configured currency',async({page})=>{
 const zones=[]
 let method
 await setup(page,{
 'GET /admin/delivery-zones':r=>r.fulfill({json:{items:zones,total:zones.length}}),
 'POST /admin/delivery-zones':r=>{
 const row={...r.request().postDataJSON(),id:7}
 zones.push(row)
 return r.fulfill({json:row,status:201})
 },
 'GET /delivery-zones':r=>r.fulfill({json:zones}),
 'GET /admin/delivery':{items:[],total:0},
 'POST /admin/delivery':r=>{method=r.request().postDataJSON();return r.fulfill({json:{id:2},status:201})}
 })
 await page.getByRole('link',{name:'Delivery zones'}).click()
 await page.getByText('Create new').click()
 await page.getByLabel('Zone name').fill('South')
 await page.getByLabel('Zone code').fill('UZ-S')
 await page.getByLabel('Active').check()
 await page.getByText('Save changes').click()
 await expect(page.locator('tbody')).toContainText('UZ-S')
 expect(zones[0]).toEqual({id:7,name:'South',code:'UZ-S',sortOrder:0,isActive:true})
 await page.getByRole('link',{name:'Delivery methods'}).click()
 await page.getByText('Create new').click()
 await expect(page.getByLabel('Currency code')).toHaveValue('USD')
 await page.setViewportSize({width:390,height:844})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.getByLabel('Delivery method',{exact:true}).fill('Express')
 await page.getByRole('combobox',{name:'Delivery zone',exact:true}).selectOption('7')
 await page.getByText('Save changes').click()
 await expect(page.getByText('Create new')).toBeVisible()
 expect(method).toEqual({name:'Express',fee:0,currency:'USD',deliveryZoneId:7,enabled:false})
})

test('store currency and brand update across admin forms',async({page})=>{
 const settings={currency:'USD',storeName:'Farm',contactEmail:'help@example.test',contactPhone:'123',storeAddress:'Main',paymentMethods:['cash'],availablePaymentMethods:[{id:'cash',name:'Cash'}]}
 await setup(page,{
 'GET /admin/settings':settings,
 'PATCH /admin/settings':r=>{Object.assign(settings,r.request().postDataJSON());return r.fulfill({json:settings})},
 'GET /admin/products':{items:[],total:0},
 'GET /admin/category-options':[]
 })
 await page.getByRole('link',{name:'Store settings'}).click()
 await page.getByLabel('Store name').fill('South Farm')
 await page.getByRole('combobox',{name:'Store currency'}).selectOption('EUR')
 await expect(page.getByText(/Prices and previous orders/)).toBeVisible()
 await page.getByText('Save changes').click()
 await expect(page.locator('.brand')).toContainText('South Farm')
 await page.getByRole('link',{name:'Products',exact:true}).click()
 await page.getByText('Create new').click()
 await expect(page.getByLabel('Currency code')).toHaveValue('EUR')
})

test('Escape closes the stock dialog and restores focus to its trigger',async({page})=>{
 await setup(page,{'GET /admin/inventory/low-stock':{items:[{id:9,sku:'ABC',productName:'Apple',label:'Pack',stockQuantity:1,lowStockThreshold:3}],total:1}})
 await page.getByRole('link',{name:/Inventory/}).click()
 const trigger=page.getByRole('button',{name:'Adjust stock'})
 await trigger.focus()
 await page.keyboard.press('Enter')
 await expect(page.getByRole('dialog')).toBeVisible()
 await expect(page.getByLabel('Quantity change')).toBeFocused()
 await page.keyboard.press('Escape')
 await expect(page.getByRole('dialog')).toHaveCount(0)
 await expect(trigger).toBeFocused()
})

test('invalid promo code stays in the form with its error description',async({page})=>{
 await setup(page,{
 'GET /admin/promo-codes':{items:[],total:0},
 'POST /admin/promo-codes':r=>r.fulfill({status:422,json:{detail:'Fix the code',violations:[{propertyPath:'code',message:'Already used'}]}})
 })
 await page.getByRole('link',{name:/Promo codes/}).click()
 await page.getByText('New promo code').click()
 const code=page.locator('input[maxlength="64"]')
 await code.fill('ONCE')
 await page.getByLabel('Value (%)').fill('10')
 await page.getByRole('button',{name:'Save promo code'}).click()
 await expect(code).toHaveAccessibleDescription('Already used')
 await expect(code).toHaveAttribute('aria-invalid','true')
 await expect(code).toHaveValue('ONCE')
})

test('overview activity, sidebar collapse and page search', async ({ page }) => {
  await setup(page, { 'GET /admin/products': { items: [], total: 0 } })
  await expect(page.locator('.activity strong')).toHaveText(['2','3','1','2'])
  await expect(page.locator('.breakdown')).toContainText('1.5')
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.click()
  await expect(page.locator('aside')).toBeHidden()
  await page.getByRole('button', { name:'Find a page' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('prod')
  await dialog.getByRole('link', { name:'Products' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('h1')).toHaveText('Products')
  await menu.click()
  await expect(page.locator('aside')).toBeVisible()
})

test('login visibility toggle preserves input and masking', async ({page})=>{
  await page.route('**/api/settings', route=>route.fulfill({json:{storeName:'Ecobazar'}}))
  await page.goto('/')
  const password=page.getByLabel('Password')
  await password.fill('sample')
  await page.getByRole('button',{name:'Show characters'}).click()
  await expect(password).toHaveAttribute('type','text')
  await page.getByRole('button',{name:'Hide characters'}).click()
  await expect(password).toHaveAttribute('type','password')
  await expect(password).toHaveValue('sample')
})

test('commerce lists show prices, payment and customer search on narrow screens',async({page})=>{
  await setup(page,{
    'GET /admin/products':{total:1,items:[{id:1,name:'Apple',price:325,currency:'USD',stock:0,unit:'kg',published:true}]},
    'GET /admin/orders':{total:1,items:[{id:1,number:'EC-10',customerName:'Sam',total:975,currency:'USD',paymentStatus:'paid',status:'delivered',placed:1770000000}]},
    'GET /admin/customers':{total:2,items:[{id:1,name:'Sam',email:'sam@example.test'},{id:2,name:'Ali',email:null}]}
  })
  for (const [section,value] of [['Products','$3.25'],['Orders','$9.75'],['Customers','sam@example.test']]){
    await page.setViewportSize({width:1280,height:800})
    await page.getByRole('link',{name:section,exact:true}).click()
    await expect(page.locator('tbody')).toContainText(value)
    await page.setViewportSize({width:360,height:740})
    await expect(page.getByText(value,{exact:true})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('.tablewrap')].every(el=>el.scrollWidth<=el.clientWidth))).toBe(true)
  }
  const field=page.getByRole('searchbox')
  await field.fill('ali')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('Ali')
  await field.fill('missing')
  await expect(page.getByText('No results')).toBeVisible()
  await field.clear()
  await expect(page.locator('tbody tr')).toHaveCount(2)
})
