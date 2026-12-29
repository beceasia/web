"""Synthetic end-to-end tests; requires Python playwright + Chromium, running site."""
import base64, pathlib, os, time, hashlib
from playwright.sync_api import sync_playwright
BASE=os.environ.get("DROP_BASE","http://localhost:3090")
BROWSER=os.environ.get("CHROMIUM","/tmp/chromium")
ROOT=pathlib.Path(os.environ.get("DROP_QA","/tmp/bece-drop-results"));ROOT.mkdir(exist_ok=True)
def button(p,name):return p.get_by_role("button",name=name,exact=True)
def token(p):return p.get_by_test_id("output-code").input_value()
def qr_payload(p):
    p.locator('img[alt="Kode QR pasangan lokal"]').wait_for(timeout=20000)
    data=p.locator('img[alt="Kode QR pasangan lokal"]').get_attribute("src")
    return {"name":"pair.png","mimeType":"image/png","buffer":base64.b64decode(data.split(",")[1])}
def wait(p,s):p.get_by_text(s,exact=True).first.wait_for(timeout=30000)
def pair(a,b):
    button(a,"Buat undangan").click(); a.get_by_test_id("output-code").wait_for(timeout=20000)
    assert "Menunggu QR jawaban" in a.get_by_test_id("pair-stage").inner_text()
    button(b,"Masuk dengan kode").click()
    # QR file decode path, no clipboard messaging or server.
    b.locator('input[accept="image/*"]').set_input_files(qr_payload(a))
    b.wait_for_function("document.querySelector('[data-testid=input-code]')?.value.startsWith('BD1')")
    assert b.get_by_test_id("input-code").input_value()==token(a)
    button(b,"Sambungkan").click(); b.get_by_test_id("output-code").wait_for(timeout=20000)
    assert "Pindai QR jawaban" in b.get_by_test_id("pair-stage").inner_text()
    a.locator('input[accept="image/*"]').set_input_files(qr_payload(b))
    a.wait_for_function("document.querySelector('[data-testid=input-code]')?.value.startsWith('BD1')")
    assert a.get_by_test_id("input-code").input_value()==token(b)
    button(a,"Sambungkan").click()
    for p in [a,b]:p.get_by_test_id("verify-code").wait_for(timeout=25000)
    assert a.get_by_test_id("verify-code").inner_text()==b.get_by_test_id("verify-code").inner_text()
    assert button(a,"Pilih file").is_disabled()
    for p in [a,b]:button(p,"Kode sama, verifikasi").click(timeout=25000)
    for p in [a,b]:wait(p,"Terverifikasi")
    print("PASS: independent contexts QR invitation and answer, identical verification code, file sending blocked pre-confirmation",flush=True)
def select(p,name,data,mime="application/octet-stream"):
    p.get_by_test_id("files").set_input_files({"name":name,"mimeType":mime,"buffer":data})
    button(p,"Kirim file berikutnya").click()
def transfer(a,b,name,data,mime):
    select(a,name,data,mime)
    b.get_by_test_id("incoming").wait_for(timeout=15000)
    assert name in b.get_by_test_id("incoming").inner_text()
    assert b.get_by_test_id("download").count()==0
    button(b,"Terima file").click()
    link=b.get_by_test_id("download");link.wait_for(timeout=90000)
    with b.expect_download(timeout=25000) as d:link.click()
    path=d.value.path(); assert path.read_bytes()==data
    assert d.value.suggested_filename==name
    wait(a,"Perangkat penerima mengonfirmasi file lengkap.")
    print("PASS: byte equality",name,len(data),hashlib.sha256(data).hexdigest(),flush=True)
    button(b,"Hapus dari sesi").click()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=BROWSER,headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    errors=[];requests=[]
    ctxA=browser.new_context(viewport={"width":1280,"height":900},accept_downloads=True)
    ctxB=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,accept_downloads=True)
    for ctx in [ctxA,ctxB]:
      ctx.add_init_script("""(()=>{let Orig=window.RTCPeerConnection;window.__testChannels=[];window.RTCPeerConnection=class extends Orig{constructor(...a){super(...a);this.addEventListener('datachannel',e=>window.__testChannels.push(e.channel));}createDataChannel(...a){let c=super.createDataChannel(...a);window.__testChannels.push(c);return c;}};})()""")
      ctx.on("request",lambda r:requests.append((r.method,r.url)))
    a=ctxA.new_page();b=ctxB.new_page()
    for pg in [a,b]:pg.on("pageerror",lambda error:errors.append(str(error)))
    a.goto(BASE+"/apps",wait_until="domcontentloaded");a.locator("article").filter(has=a.get_by_role("heading",name="BECE Drop",exact=True)).locator("a[href='/apps/bece-drop']").click()
    a.wait_for_url("**/apps/bece-drop")
    b.goto(BASE+"/apps/bece-drop",wait_until="domcontentloaded")
    for pg in [a,b]:pg.get_by_role("heading",name="BECE Drop",exact=True).wait_for()
    pair(a,b)
    select(a,"reject.txt",b"never received","text/plain")
    b.get_by_test_id("incoming").wait_for();button(b,"Tolak").click();wait(a,"Penerima menolak file.")
    assert b.get_by_test_id("download").count()==0
    print("PASS: recipient rejection, no download",flush=True)
    transfer(a,b,"uji-é.bin",bytes(range(256))*65536,"application/octet-stream") # 16 MiB
    transfer(b,a,"balik.txt",b"synthetic test: return direction\n","text/plain")
    transfer(a,b,"empty.bin",b"","application/octet-stream")
    # Cancel an offered transfer. No payload accepted.
    select(a,"cancel.bin",b"x"*1024*1024);b.get_by_test_id("incoming").wait_for()
    button(a,"Batalkan transfer").click();wait(a,"Terputus");wait(b,"Terputus")
    assert b.get_by_test_id("download").count()==0
    print("PASS: cancellation closes both peers",flush=True)
    pair(a,b)
    # Send invalid protocol control from test peer after verification. No data uploaded.
    a.evaluate("window.__testChannels.at(-1).send(JSON.stringify({t:'offer',info:{id:'bad',name:'x',size:999999999,mime:'text/plain'}}))")
    wait(b,"Terputus");wait(a,"Terputus")
    print("PASS: malformed metadata closed peer",flush=True)
    for width in [320,375,390,430]:
      b.set_viewport_size({"width":width,"height":844});b.reload(wait_until="domcontentloaded")
      assert b.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    b.screenshot(path=str(ROOT/"mobile.png"),full_page=True)
    a.screenshot(path=str(ROOT/"desktop.png"),full_page=True)
    assert not errors,errors
    assert not [r for r in requests if r[0]!="GET" or not r[1].startswith(BASE)], [r for r in requests if r[0]!="GET" or not r[1].startswith(BASE)]
    print("PASS: mobile widths 320/375/390/430 no horizontal overflow; no browser errors; zero POST or external HTTP requests.",flush=True)
    browser.close()
