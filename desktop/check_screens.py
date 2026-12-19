"""Offline browser smoke tests. Build the apps first. Staff data stays in memory."""
from pathlib import Path
from playwright.sync_api import sync_playwright

desktop = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    p = browser.new_page(viewport={'width':1280,'height':800})
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    def at(n):
        p.evaluate("v=>scrollTo(0,v*(document.querySelector('#track').offsetHeight-innerHeight))",n)
        p.wait_for_timeout(150)
    def shot(name):
        target=desktop/'build'/'screens'
        target.mkdir(exist_ok=True, parents=True)
        p.screenshot(path=str(target/(name+'.png')))
    for w,h in [(1280,800),(390,844),(360,680)]:
     p.set_viewport_size({'width':w,'height':h})
     p.goto((desktop/'cmd/guest/ui/index.html').as_uri())
     assert p.locator('#home').count()==0
     at(1);assert p.locator('#home').count()==0
     p.click('#final [data-go=home]');p.wait_for_url('**/home.html')
     p.wait_for_timeout(850);shot('ue-new'+str(w))
     assert p.locator('.item').count()==4
     p.click('.item >> nth=0');assert p.locator('#cart').is_visible();p.click('#keep')
     p.go_back();p.wait_for_timeout(350)
     print(w,p.url.split('/')[-1],p.locator('#home').count())
    p.set_viewport_size({'width':1280,'height':800})
    p.on('console',lambda m:print(m.text[:125]) if m.type=='error' else None)
    p.add_init_script("""const foods=['Classic Burger','Margherita Pizza','Creamy Alfredo','Fudge Brownie'].map((Name,i)=>({ID:'c12345123'+i,Name,Category:['Burger','Pizza','Pasta','Dessert'][i],Img:'/assets/'+['classic-burger','margherita-pizza','creamy-alfredo','fudge-brownie'][i]+'.jpeg',Price:[220,299,249,160][i],Eta:15}));
    const tickets=Array.from({length:32},(_,i)=>({ID:'a00b'+(100+i),When:new Date(Date.now()-i*17280000).toISOString(),Table:i%3===0?6:i%2?0:4,Status:i===0?'PREPARING':i===2?'OUT_FOR_DELIVERY':i%3===0||i%2===0?'PAID':'DELIVERED',Items:[{...foods[i%4],Qty:1}],Total:foods[i%4].Price}));
    const desk={Login:async()=> 'Test owner',Workspace:async()=>({Orders:tickets,Menu:foods,Bookings:[],Reviews:[]}),Logout:()=>{}};
    window.go={main:{App:desk,Waiter:{Login:async()=> 'Waiter',Logout:()=>{},Service:async()=>({Menu:foods,Tickets:tickets.filter(o=>o.Table&&o.Status!=='PAID')}),Send:async(t,id,ls)=>tickets.unshift({ID:id,Table:t,Items:ls.map(l=>({...l,Name:foods[0].Name})),Status:'PLACED',Total:220})}}};""")
    for page in ['ui','waiter']:
     p.goto((desktop/page/'index.html').as_uri())
     p.fill('input[name=email]','user@example.invalid');p.fill('input[name=password]','test');p.press('input[name=password]','Enter')
     if page=='ui':
      p.wait_for_selector('.studio');shot('signal')
      p.click('button[data-channel="Dine-in"]')
      p.click('button[data-page="Floor plan"]');p.click('button[data-table="6"]');shot('shift')
      p.click('button[data-page="Orders"]');p.wait_for_selector('.receipt')
      p.click('#logout')
     else:
      p.click('[data-table="6"]');p.click('.dish >> nth=0');p.fill('[name=note]','No onions');p.click('#yes');p.wait_for_timeout(280)
      shot('sea')
      p.click('#send');p.click('#yes');p.wait_for_selector('.ticket:has-text("Pending")')
      p.click('button[data-tab=kitchen]');p.wait_for_selector('.kitchen .ticket')
      p.click('#logout')
    print('Staff click tests passed')
    assert not errors,errors
    browser.close()
