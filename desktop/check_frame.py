"""Test the desktop chrome with a small stand-in for the Wails runtime."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parent
shots=root/"build"/"screens"/"live"
shots.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for role,folder in [("Customer","cmd/guest/ui"),("Owner","ui"),("Waiter","waiter")]:
        p=browser.new_page(viewport={"width":1280,"height":800})
        p.set_default_timeout(4000)
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.add_init_script("""
        window.calls=[];
        window.go={bridge:{Client:{
         Call:async()=>JSON.stringify({data:'ok'}),
         FrameReady:()=>calls.push('ready'),ApproveExit:()=>calls.push('approve')
        }}};
        let isBig=false;
        window.runtime={
         WindowIsMaximised:()=>isBig,
         WindowMinimise:()=>calls.push('min'),
         WindowToggleMaximise:()=>{isBig=!isBig;dispatchEvent(new Event("resize"))},
         EventsOn:(name,cb)=>{window.attemptClose=cb},
         Quit:()=>calls.push('quit')
        };
        """)
        p.goto((root/folder/"index.html").as_uri())
        expect(p.locator("#ueDrag")).to_contain_text(role)
        if role == "Waiter":
            expect(p.locator("#ueLink")).to_have_text("Connected")
        else:
            expect(p.locator("#ueLink, #connection")).to_have_count(0)
        assert p.locator("#ueDrag img").evaluate("img=>img.naturalWidth>0")
        p.click("#ueMin")
        p.click("#ueMax")
        expect(p.locator("#ueMax")).to_have_attribute("title","Restore")
        p.dblclick("#ueDrag")
        expect(p.locator("#ueMax")).to_have_attribute("title","Maximize")
        if role == "Waiter":
            p.click("#ueLink")
            expect(p.locator("#ueHeading")).to_have_text("Connected to Urban Eats")
            p.keyboard.press("Escape")
        p.screenshot(path=shots/(role+"-bar.png"))
        p.click("#ueClose")
        p.click("#ueStay")
        expect(p.locator("#uePopup")).not_to_be_visible()
        p.evaluate("attemptClose()")
        p.wait_for_timeout(350)
        p.screenshot(path=shots/(role+"-popup.png"))
        p.click("#ueAccept")
        assert p.evaluate("calls")==["ready","min","approve","quit"]
        assert not errors,errors
        print(role,"title bar and popups passed")
        p.close()
    browser.close()
