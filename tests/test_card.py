"""Browser tests for climate-graph-card (stubbed hass, headless Chromium).

Run: python tests/test_card.py   (needs `pip install playwright` and
`playwright install chromium`).
"""
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

JS = (Path(__file__).resolve().parent.parent / "lovelace-climate-graph-card.js").read_text()
HTML = """<html><body style="margin:0;background:#1c1c1c;font-family:sans-serif;color:#eee">
<div style="width:486px;padding:8px;display:grid;gap:14px">
<climate-graph-card id=a></climate-graph-card><climate-graph-card id=b></climate-graph-card><climate-graph-card id=c></climate-graph-card><climate-graph-card id=d></climate-graph-card></div>
<style>:root{--primary-text-color:#eee;--secondary-text-color:#aaa;--rgb-primary-text-color:238,238,238;--primary-color:#03a9f4;--disabled-text-color:#777}
ha-card{display:block;border-radius:12px}
ha-icon{display:inline-block;width:20px;height:20px;font-size:11px;text-align:center;line-height:20px;overflow:hidden}
ha-icon::before{content:attr(icon);display:none}ha-icon[icon]::after{content:'●'}</style></body></html>"""


EVALUATE = """async()=>{
          const now=Date.now(); const calls=[]; const svc=[];
          const attrs={hvac_modes:['off','heat','cool','heat_cool'],min_temp:50,max_temp:90,fan_modes:['on','auto'],current_temperature:69,temperature:69,target_temp_high:null,target_temp_low:null,fan_mode:'on',hvac_action:'idle',preset_mode:'PermanentHold',friendly_name:'Main Thermostat',supported_features:411};
          const S=(s,a={})=>({state:String(s),attributes:a});
          const hist=(base,amp,ph,attr)=>{const r=[];for(let i=0;i<=96;i++){const t=now-24*3600e3+i*900e3;const v=(base+amp*Math.sin(i/96*6.28+ph)).toFixed(1);r.push(attr?{s:'heat',a:{current_temperature:+v},lu:t/1000}:{s:v,lu:t/1000})}return r};
          const hass={config:{unit_system:{temperature:'°F'}},states:{'climate.main':S('heat',attrs),'sensor.in':S(71.2,{unit_of_measurement:'°F'}),'sensor.out':S(41.3,{unit_of_measurement:'°F'}),'sensor.cond':S('x',{icon:'mdi:weather-cloudy'})},
            callWS:async(m)=>{calls.push(m);const o={};for(const id of m.entity_ids){o[id]=id==='climate.main'?hist(69,2,0,true):id==='sensor.in'?hist(70,2,0):id==='sensor.in2'?hist(72,0,0):hist(45,8,1)}return o},
            callService:(d,s,x)=>svc.push([d,s,x])};
          const A=document.getElementById('a'),B=document.getElementById('b'),C=document.getElementById('c'),D=document.getElementById('d');
          A.setConfig({entity:'climate.main'});
          B.setConfig({entity:'climate.main',primary_temperature_entity:'sensor.in',secondary_temperature_entity:'sensor.out',secondary_temperature_icon_entity:'sensor.cond'});
          C.setConfig({entity:'climate.main',show_graph:false,show_header:false});
          D.setConfig({entity:'climate.main',show_controls:false,secondary_temperature_entity:'sensor.out',hvac_modes:['heat_cool','heat','cool','off']});
          for(const e of [A,B,C,D]) e.hass=hass;
          await new Promise(r=>setTimeout(r,1400));
          const out={calls:calls.map(c=>[c.entity_ids,c.minimal_response,c.no_attributes])};
          const q=(e,s)=>[...e.shadowRoot.querySelectorAll(s)];
          const txt=(e,s)=>q(e,s).map(x=>x.textContent);
          out.A={tiles:q(A,'.tile').length,p:txt(A,'.p'),s:txt(A,'.s'),lines:q(A,'.line').map(l=>l.getAttribute('stroke')),vals:txt(A,'.val'),modes:q(A,'.modes button').map(b=>b.dataset.mode+(b.classList.contains('on')?'*':''))};
          out.B={tiles:q(B,'.tile').length,p:txt(B,'.p'),s:txt(B,'.s'),icons:q(B,'ha-icon').slice(0,2).map(i=>i.getAttribute('icon')),lines:q(B,'.line').map(l=>l.getAttribute('stroke'))};
          out.C={header:q(C,'.header').length,graph:q(C,'.graph').length,controls:q(C,'.controls').length};
          out.D={header:q(D,'.header').length,graph:q(D,'.graph').length,controls:q(D,'.controls').length};
          // controls
          const I=()=>A.shadowRoot.querySelector('button[data-dir=inc]'); I().click(); I().click();
          out.pending=txt(A,'.val');
          await new Promise(r=>setTimeout(r,1200)); out.svc1=JSON.parse(JSON.stringify(svc));
          A.shadowRoot.querySelector('button[data-mode=cool]').click(); out.svc2=svc[svc.length-1];
          const Dc=()=>A.shadowRoot.querySelector('button[data-dir=dec]'); for(let i=0;i<60;i++) Dc().click(); out.clamp=txt(A,'.val');
          await new Promise(r=>setTimeout(r,1200)); out.svc3=svc[svc.length-1];
          // heat_cool range
          const a2={...attrs,target_temp_low:68,target_temp_high:74,temperature:null};
          hass.states={...hass.states,'climate.main':S('heat_cool',a2)}; A.hass={...hass};
          out.range=txt(A,'.val'); out.range_line=A.shadowRoot.querySelector('.line').getAttribute('stroke');
          A.shadowRoot.querySelector('button[data-which=high][data-dir=inc]').click(); await new Promise(r=>setTimeout(r,1200)); out.svc4=svc[svc.length-1];
          // unavailable
          hass.states={...hass.states,'climate.main':S('unavailable',{})}; A.hass={...hass}; out.unavail={dis:q(A,'button').every(b=>b.disabled),p:txt(A,'.p')};
          hass.states={...hass.states,'climate.main':S('heat',attrs)}; A.hass={...hass};
          // tap actions
          let ev=[]; const rec=(el)=>el.addEventListener('hass-action',e=>ev.push([e.detail.config.entity,e.detail.config.tap_action.action]));
          rec(B); q(B,'.tile')[0].click(); q(B,'.tile')[1].click(); B.shadowRoot.querySelector('.graph').click(); B.shadowRoot.querySelector('.controls').click(); B.shadowRoot.querySelector('.modes button').click();
          out.taps_default=JSON.parse(JSON.stringify(ev)); ev.length=0;
          B.setConfig({entity:'climate.main',primary_temperature_entity:'sensor.in',secondary_temperature_entity:'sensor.out',primary_temperature_icon:'mdi:home',secondary_temperature_icon:'mdi:tree',header_tap_action:{action:'navigate',navigation_path:'/h'},graph_tap_action:{action:'navigate',navigation_path:'energy'},control_tap_action:{action:'navigate',navigation_path:'/c'}}); B.hass=hass;
          await new Promise(r=>setTimeout(r,300));
          B.shadowRoot.querySelector('.header').click(); B.shadowRoot.querySelector('.graph').click(); B.shadowRoot.querySelector('.controls').click(); B.shadowRoot.querySelector('.modes button').click(); B.shadowRoot.querySelector('.grp').click();
          out.taps_cfg=JSON.parse(JSON.stringify(ev)); out.icons2=q(B,'.tile ha-icon').map(i=>i.getAttribute('icon')); ev.length=0;
          B.setConfig({entity:'climate.main',header_tap_action:{action:'none'}}); B.hass=hass; B.shadowRoot.querySelector('.header').click(); out.header_none=ev.length; out.cursor=[B.shadowRoot.querySelector('.header').classList.contains('tap'),B.shadowRoot.querySelector('.graph').classList.contains('tap')];
          const E=document.getElementById('c'); E.setConfig({entity:'climate.main',show_graph:false}); E.hass=hass; out.alias=E.shadowRoot.querySelectorAll('.graph').length;
          for(const bad of [{}, {entity:'light.x'}]) { try{A.setConfig(bad);out.bad=(out.bad||[]).concat('no error')}catch(e){out.bad=(out.bad||[]).concat(e.message)} }
          A.setConfig({entity:'climate.main'}); A.hass=hass;
          await new Promise(r=>setTimeout(r,1400));
          // shared scale (default) versus separate axes
          const mkcard=async(cfg)=>{const x=document.createElement('climate-graph-card');document.body.appendChild(x);x.setConfig(cfg);x.hass=hass;await new Promise(r=>setTimeout(r,600));const d=x.shadowRoot.querySelector('.line').getAttribute('d');return parseFloat(d.split(',')[1])};
          out.axis_shared=await mkcard({entity:'climate.main',primary_temperature_entity:'sensor.in2',secondary_temperature_entity:'sensor.out'});
          out.axis_separate=await mkcard({entity:'climate.main',primary_temperature_entity:'sensor.in2',secondary_temperature_entity:'sensor.out',separate_axes:true});
          const gs=getComputedStyle(A.shadowRoot.querySelector('.graph')); out.radius=[gs.borderTopLeftRadius,gs.borderTopRightRadius,gs.borderBottomLeftRadius,gs.borderBottomRightRadius];
          const mkAnim=async(cfg)=>{const x=document.createElement('climate-graph-card');document.body.appendChild(x);x.setConfig(cfg);x.hass=hass;await new Promise(r=>setTimeout(r,500));return [...x.shadowRoot.querySelectorAll('clipPath rect')].map(a=>a.getAttribute('data-delay'))};
          out.anim=await mkAnim({entity:'climate.main',primary_temperature_entity:'sensor.in',secondary_temperature_entity:'sensor.out'});
          out.anim_off=await mkAnim({entity:'climate.main',primary_temperature_entity:'sensor.in',secondary_temperature_entity:'sensor.out',animate:false});
          out.anim_slow=await mkAnim({entity:'climate.main',primary_temperature_entity:'sensor.in',secondary_temperature_entity:'sensor.out',animation_duration:2});
          return out}"""

EVALUATE2 = """async()=>{
  const S=(s,a={})=>({state:String(s),attributes:a});
  const attrs={hvac_modes:['off','heat','cool','heat_cool'],min_temp:50,max_temp:90,current_temperature:69,temperature:69,supported_features:1};
  const svc=[];
  const hass={config:{unit_system:{temperature:'\u00b0F'}},states:{'climate.main':S('heat',attrs),'sensor.out':S(41.3,{unit_of_measurement:'\u00b0F'})},
    callWS:async(m)=>{const o={};for(const id of m.entity_ids)o[id]=[];return o},callService:(d,s,x)=>svc.push([d,s,x])};
  const mk=async(cfg,h=hass)=>{const x=document.createElement('climate-graph-card');document.body.appendChild(x);x.setConfig(cfg);x.hass=h;await new Promise(r=>setTimeout(r,150));return x};
  const q=(e,s)=>[...e.shadowRoot.querySelectorAll(s)];
  const out={};

  let e=await mk({entity:'climate.main'});
  out.default_state=q(e,'.st').length;
  out.default_empty_name_shown=getComputedStyle((await mk({entity:'climate.main',primary_name:'',show_graph:false})).shadowRoot.querySelector('.n')).display!=='none';
  out.default_temp_control=[q(e,'.temp').length,getComputedStyle(e.shadowRoot.querySelector('.controls')).gridTemplateColumns.split(' ').length];

  e=await mk({entity:'climate.main',show_state:true});
  const info=e.shadowRoot.querySelector('.info');
  out.state={order:[...info.children].map(c=>c.className),n:q(e,'.n')[0].textContent,st:q(e,'.st')[0].textContent};
  e.hass={...hass,states:{...hass.states,'climate.main':S('heat_cool',attrs)}};out.heat_cool=q(e,'.st')[0].textContent;
  e.hass={...hass,states:{...hass.states,'climate.main':S('off',attrs)}};out.off=q(e,'.st')[0].textContent;
  e.hass={...hass,states:{...hass.states,'climate.main':S('unavailable',{})}};out.unavailable=q(e,'.st')[0].textContent;
  e.hass={...hass,states:{}};out.missing=q(e,'.st')[0].textContent;

  e=await mk({entity:'climate.main',show_state:true,primary_name:''});
  out.empty_name={nameHidden:getComputedStyle(q(e,'.n')[0]).display==='none',st:q(e,'.st')[0].textContent,
    stBelowTemp:q(e,'.info')[0].getBoundingClientRect().height};

  e=await mk({entity:'climate.main',show_state:true,secondary_temperature_entity:'sensor.out'});
  out.two_tiles_state=q(e,'.tile').map(t=>t.querySelectorAll('.st').length);

  e=await mk({entity:'climate.main',show_state:true},{...hass,formatEntityState:x=>'Heating '+x.state});
  out.formatter=q(e,'.st')[0].textContent;

  e=await mk({entity:'climate.main',show_temperature_control:false,hvac_modes:['heat','off']});
  out.no_temp={temp:q(e,'.temp').length,vals:q(e,'.val').length,modes:q(e,'.modes button').map(b=>b.dataset.mode),
    columns:getComputedStyle(e.shadowRoot.querySelector('.controls')).gridTemplateColumns.split(' ').length};
  q(e,'.modes button')[1].click();out.no_temp_call=svc[svc.length-1];
  e.hass={...hass,states:{...hass.states,'climate.main':S('unavailable',{})}};out.no_temp_unavailable=q(e,'.modes button').every(b=>b.disabled);
  e.hass={...hass,states:{}};out.no_temp_missing=q(e,'.modes button').length;
  {const C=customElements.get('climate-graph-card');const form=C.getConfigForm();
   const names=(sch)=>sch.flatMap(i=>i.schema?names(i.schema):[i.name]);
   const sec=form.schema.filter(i=>i.type==='expandable');
   out.groups=sec.map(i=>[i.name,i.title,i.flatten===true,i.schema.map(f=>f.name)]);
   out.top=form.schema.filter(i=>i.type!=='expandable').map(i=>i.name);
   out.labels=['entity','fill','show_header','mode_colors','control_tap_action','nothing_known'].map(n=>form.computeLabel({name:n}));
   out.help=[form.computeHelper({name:'hvac_modes'})!==undefined,form.computeHelper({name:'entity'})===undefined];
   out.noHelpCrash=sec.map(i=>form.computeHelper({name:i.name}));
   out.preview=(window.customCards.find(c=>c.type==='climate-graph-card')||{}).preview;
   const CS=(n,a)=>({state:'heat',attributes:a||{}});
   out.stubs={none:C.getStubConfig({states:{}}),nohass:C.getStubConfig(),
     first:C.getStubConfig({states:{'light.x':CS(),'climate.a':CS(),'climate.c':CS(),'climate.b':CS()}}),
     withTemp:C.getStubConfig({states:{'climate.a':CS(0,{}),'climate.b':CS(0,{current_temperature:70})}})};}
  out.form=[];
  return out}"""


EVALUATE3 = """async()=>{
  const S=(s,a={})=>({state:String(s),attributes:a});
  const attrs={hvac_modes:['off','heat'],min_temp:50,max_temp:90,current_temperature:69,temperature:69,supported_features:1};
  const svc=[];
  const hass={config:{unit_system:{temperature:'\u00b0F'}},states:{'climate.main':S('heat',attrs),
    'switch.main':S('off',{friendly_name:'Main Head'}),'switch.rain':S('on',{friendly_name:'Rain Head',icon:'mdi:waves'}),
    'sensor.x':S('7',{friendly_name:'Sensor X'}),'light.gone':S('unavailable',{friendly_name:'Gone'})},
    callWS:async(m)=>{const o={};for(const id of m.entity_ids)o[id]=[];return o},callService:(d,s,x)=>svc.push([d,s,x])};
  const mk=async(cfg,h=hass)=>{const x=document.createElement('climate-graph-card');document.body.appendChild(x);x.setConfig(cfg);x.hass=h;await new Promise(r=>setTimeout(r,150));return x};
  const q=(e,s)=>[...e.shadowRoot.querySelectorAll(s)];
  const out={};
  let e=await mk({entity:'climate.main',show_graph:false,show_header:false,control_entities:['switch.main',{entity:'switch.rain',name:'Rain',icon:'mdi:shower'},'sensor.x','light.gone']});
  const btn=q(e,'.ext');
  out.count=btn.length;
  out.names=btn.map(b=>b.querySelector('.p').textContent);
  out.states=btn.map(b=>b.querySelector('.s').textContent);
  out.icons=btn.map(b=>b.querySelector('ha-icon').getAttribute('icon'));
  out.on=btn.map(b=>b.classList.contains('on'));
  out.disabled=btn.map(b=>b.disabled);
  out.cols=q(e,'.extras')[0].style.gridTemplateColumns;
  out.centered=getComputedStyle(btn[0]).justifyContent;
  const rr=(x)=>x.getBoundingClientRect(); const r0=[rr(btn[0].querySelector('ha-icon')),rr(btn[0].querySelector('.p')),rr(btn[0].querySelector('.s'))];
  out.one_line=[Math.abs((r0[0].top+r0[0].height/2)-(r0[1].top+r0[1].height/2))<6, r0[1].right<=r0[2].left+0.5, Math.round(rr(btn[0]).height)<=40];
  const mb=q(e,'.modes button:not(.on)')[0]; const cs0=getComputedStyle(btn[0]), cm=getComputedStyle(mb);
  out.same_style=[cs0.backgroundColor===cm.backgroundColor,cs0.borderRadius===cm.borderRadius,parseFloat(cs0.height)>=36,getComputedStyle(btn[1]).backgroundColor!==cs0.backgroundColor];
  btn[0].click(); btn[1].click(); btn[3].click();
  out.svc=JSON.parse(JSON.stringify(svc));
  const ev=[]; e.addEventListener('hass-action',x=>ev.push([x.detail.config.entity,x.detail.config.tap_action.action]));
  btn[2].click();
  out.more_info=ev.slice();
  hass.states={...hass.states,'switch.main':S('on',{friendly_name:'Main Head'})}; e.hass={...hass};
  out.live=[q(e,'.ext')[0].classList.contains('on'),q(e,'.ext')[0].querySelector('.s').textContent];
  hass.formatEntityState=(st)=>'T:'+st.state; hass.states={...hass.states,'switch.main':S('off',{friendly_name:'Main Head'})}; e.hass={...hass};
  out.formatted=q(e,'.ext')[0].querySelector('.s').textContent;
  // custom tap_action replaces the toggle
  svc.length=0; ev.length=0;
  let f=await mk({entity:'climate.main',control_entities:[{entity:'switch.main',tap_action:{action:'navigate',navigation_path:'/x'}},{entity:'light.gone',tap_action:{action:'more-info'}}]});
  f.addEventListener('hass-action',x=>ev.push([x.detail.config.entity,x.detail.config.tap_action.action]));
  q(f,'.ext')[0].click(); q(f,'.ext')[1].click();
  out.custom=[JSON.parse(JSON.stringify(svc)),ev.slice(),q(f,'.ext')[1].disabled];
  out.one_col=(await mk({entity:'climate.main',control_entities:['switch.main']})).shadowRoot.querySelector('.extras').style.gridTemplateColumns;
  // header temperature size and units
  const hz=async(cfg)=>{const x=await mk({entity:'climate.main',primary_temperature_entity:'sensor.in',secondary_temperature_entity:'sensor.out',show_graph:false,...cfg});const p=q(x,'.tile .p');return {txt:p.map(n=>n.textContent),fs:p.map(n=>getComputedStyle(n).fontSize),nm:q(x,'.tile .n').map(n=>getComputedStyle(n).fontSize),val:q(x,'.val').map(n=>getComputedStyle(n).fontSize)}};
  hass.states={...hass.states,'sensor.in':S(71.2,{unit_of_measurement:'\u00b0F'}),'sensor.out':S(41.3,{unit_of_measurement:'\u00b0F'})};
  out.sz_default=await hz({});
  out.sz_num=(await hz({temperature_size:22})).fs;
  out.sz_text=(await hz({temperature_size:'1.5rem'})).fs;
  out.sz_numtext=(await hz({temperature_size:'18'})).fs;
  out.sz_calc=(await hz({temperature_size:'calc(10px + 6px)'})).fs;
  out.sz_other=await hz({temperature_size:30});
  out.units_off=(await hz({show_units:false})).txt;
  out.units_on=(await hz({show_units:true})).txt;
  out.units_missing=await (async()=>{const x=await mk({entity:'climate.main',primary_temperature_entity:'sensor.nope',show_graph:false,show_units:false});return q(x,'.tile .p')[0].textContent})();
  out.sz_errors=[{temperature_size:0},{temperature_size:-3},{temperature_size:'big'},{temperature_size:'12 px'},{temperature_size:{}},{temperature_size:true},{temperature_size:'0px'}].map(c=>{try{document.createElement('climate-graph-card').setConfig({entity:'climate.main',...c});return 'no error'}catch(er){return er.message.startsWith('temperature_size')?'error':er.message}});
  out.sz_unset_ok=(()=>{try{document.createElement('climate-graph-card').setConfig({entity:'climate.main',temperature_size:null});document.createElement('climate-graph-card').setConfig({entity:'climate.main',temperature_size:''});return 'ok'}catch(er){return er.message}})();
  const none=await mk({entity:'climate.main'});
  out.none=[q(none,'.extras').length,none.getGridOptions().rows,none.getCardSize(),f.getGridOptions().rows,f.getCardSize()];
  const tall=await mk({entity:'climate.main',show_graph:false,show_header:false,show_controls:false,control_entities:['switch.main']});
  out.alone=[q(tall,'.controls').length,q(tall,'.extras').length,tall.getGridOptions().rows];
  // missing entity: renders, disabled, no error
  const miss=await mk({entity:'climate.main',control_entities:['switch.nope']});
  out.missing=[q(miss,'.ext .p')[0].textContent,q(miss,'.ext')[0].disabled];
  out.errors=[{control_entities:'switch.a'},{control_entities:['nope']},{control_entities:[{name:'x'}]},{control_entities:[5]},{control_entities:[null]}].map(c=>{try{document.createElement('climate-graph-card').setConfig({entity:'climate.main',...c});return 'no error'}catch(er){return er.message.startsWith('control_entities')?'error':er.message}});
  out.empty_ok=(()=>{try{document.createElement('climate-graph-card').setConfig({entity:'climate.main',control_entities:[]});return 'ok'}catch(er){return er.message}})();
  return out;
}"""


def check3(r):
    f = []
    def eq(name, got, want):
        if got != want:
            f.append(f"{name}\n   got  {got!r}\n   want {want!r}")
    eq("extra buttons", r["count"], 4)
    eq("names: friendly name unless overridden", r["names"], ["Main Head", "Rain", "Sensor X", "Gone"])
    eq("state text under the name", r["states"], ["Off", "On", "7", "Unavailable"])
    eq("icons: override, entity icon, domain default", r["icons"][:2] + [r["icons"][2]], ["mdi:toggle-switch-variant", "mdi:shower", "mdi:circle-outline"])
    eq("on state", r["on"], [False, True, False, False])
    eq("unavailable is disabled", r["disabled"], [False, False, False, True])
    eq("each button centers its icon and text in its column", r["centered"], "center")
    eq("icon, name and state on one line", r["one_line"], [True, True, True])
    eq("same pill style as the mode buttons (background, radius, min height; on is tinted)", r["same_style"], [True, True, True, True])
    eq("two columns", r["cols"], "repeat(2, minmax(0px, 1fr))")
    eq("tap toggles; disabled does nothing", r["svc"], [["homeassistant", "toggle", {"entity_id": "switch.main"}], ["homeassistant", "toggle", {"entity_id": "switch.rain"}]])
    eq("non-toggle domain opens more-info", r["more_info"], [["sensor.x", "more-info"]])
    eq("follows the entity", r["live"], [True, "On"])
    eq("uses Home Assistant's state formatter", r["formatted"], "T:off")
    eq("custom tap_action replaces the toggle", r["custom"], [[], [["switch.main", "navigate"], ["light.gone", "more-info"]], False])
    eq("default header temperature size and units", [r["sz_default"]["fs"], r["sz_default"]["txt"]], [["14px", "14px"], ["71.2 \u00b0F", "41.3 \u00b0F"]])
    eq("temperature_size: number is pixels", r["sz_num"], ["22px", "22px"])
    eq("temperature_size: a CSS length", r["sz_text"], ["24px", "24px"])
    eq("temperature_size: numeric text is pixels", r["sz_numtext"], ["18px", "18px"])
    eq("temperature_size: calc()", r["sz_calc"], ["16px", "16px"])
    eq("the size changes only the temperatures, not the labels or target values", [r["sz_other"]["nm"], r["sz_other"]["val"]], [["12px", "12px"], r["sz_default"]["val"]])
    eq("show_units false hides the unit on both tiles", r["units_off"], ["71.2", "41.3"])
    eq("show_units true keeps it", r["units_on"], ["71.2 \u00b0F", "41.3 \u00b0F"])
    eq("no reading still shows a dash", r["units_missing"], "\u2014")
    eq("bad temperature_size is an error", r["sz_errors"], ["error"] * 7)
    eq("null or empty temperature_size is fine", r["sz_unset_ok"], "ok")
    eq("one item is one column", r["one_col"], "repeat(1, minmax(0px, 1fr))")
    eq("no extras by default; size counts the row", r["none"], [0, 4, 4, 5, 5])
    eq("extras alone", r["alone"], [0, 1, 1])
    eq("missing entity: shows the id, disabled", r["missing"], ["switch.nope", True])
    eq("bad control_entities are errors", r["errors"], ["error"] * 5)
    eq("empty list is fine", r["empty_ok"], "ok")
    return f

def check(res, errs, res2):
    failures = []

    def eq(name, got, want):
        if got != want:
            failures.append(f"{name}: got {got!r}, want {want!r}")

    calls = res["calls"]
    # Climate history needs attributes; plain sensors use the light request.
    eq("climate history request", calls[0], [["climate.main"], False, False])
    eq("sensor history request", calls[1], [["sensor.in", "sensor.out"], True, True])
    eq("minimal: one tile", res["A"]["tiles"], 1)
    eq("minimal: temperature", res["A"]["p"], ["69.0 \u00b0F"])
    eq("minimal: label", res["A"]["s"], ["Indoor"])
    eq("minimal: heat mode color", res["A"]["lines"], ["#FF6F22"])
    eq("minimal: target", res["A"]["vals"], ["69"])
    eq("minimal: mode buttons", res["A"]["modes"], ["heat_cool", "heat*", "cool", "off"])
    eq("two tiles", res["B"]["tiles"], 2)
    eq("two tiles: values", res["B"]["p"], ["71.2 \u00b0F", "41.3 \u00b0F"])
    eq("two tiles: icons", res["B"]["icons"], ["mdi:fire", "mdi:weather-cloudy"])
    eq("two tiles: line colors", res["B"]["lines"], ["#FF6F22", "#AC9CAF"])
    eq("controls only", res["C"], {"header": 0, "graph": 0, "controls": 1})
    eq("no controls", res["D"], {"header": 1, "graph": 1, "controls": 0})
    eq("pending target", res["pending"], ["71"])
    eq("set_temperature", res["svc1"], [["climate", "set_temperature", {"entity_id": "climate.main", "temperature": 71}]])
    eq("hvac mode call", res["svc2"], ["climate", "set_hvac_mode", {"entity_id": "climate.main", "hvac_mode": "cool"}])
    eq("clamped to min_temp", res["clamp"], ["50"])
    eq("range values", res["range"], ["68", "74"])
    eq("range call", res["svc4"], ["climate", "set_temperature", {"entity_id": "climate.main", "target_temp_low": 68, "target_temp_high": 75}])
    eq("unavailable", res["unavail"], {"dis": True, "p": ["\u2014"]})
    eq("default taps", res["taps_default"], [["climate.main", "more-info"]] * 2)
    eq("configured taps", res["taps_cfg"], [["climate.main", "navigate"]] * 4)
    eq("icon overrides", res["icons2"], ["mdi:home", "mdi:tree"])
    eq("header action none", res["header_none"], 0)
    eq("cursor classes", res["cursor"], [False, False])
    eq("show_graph false", res["alias"], 0)
    eq("config errors", res["bad"], ["entity is required and must be a climate entity"] * 2)
    # The flat 72 line sits at the top of a shared scale, mid-height on its own.
    if not res["axis_shared"] < 10:
        failures.append(f"shared axis: flat line at y={res['axis_shared']}, want near the top")
    if not 40 < res["axis_separate"] < 55:
        failures.append(f"separate axes: flat line at y={res['axis_separate']}, want mid-height")
    eq("graph corners: square top, rounded bottom", res["radius"], ["0px", "0px", "25px", "25px"])
    eq("lines animate one after the other", res["anim"], ["0", "1"])
    eq("no animation when disabled", res["anim_off"], [])
    eq("animation duration", res["anim_slow"], ["0", "2"])
    eq("page errors", errs, [])
    eq("show_state is off by default", res2["default_state"], 0)
    eq("empty name keeps its line without show_state", res2["default_empty_name_shown"], True)
    eq("temperature control on by default", res2["default_temp_control"], [1, 2])
    eq("state sits after temperature and name", res2["state"], {"order": ["p", "s n", "s st"], "n": "Indoor", "st": "Heat"})
    eq("state text from the raw state", [res2["heat_cool"], res2["off"], res2["unavailable"]], ["Heat cool", "Off", "Unavailable"])
    eq("state with no entity", res2["missing"], "")
    eq("empty name gives way to the state", [res2["empty_name"]["nameHidden"], res2["empty_name"]["st"]], [True, "Heat"])
    eq("state only on the first tile", res2["two_tiles_state"], [1, 0])
    eq("state uses Home Assistant's formatter", res2["formatter"], "Heating heat")
    eq("no temperature control", [res2["no_temp"]["temp"], res2["no_temp"]["vals"], res2["no_temp"]["modes"], res2["no_temp"]["columns"]], [0, 0, ["heat", "off"], 1])
    eq("mode buttons still work", res2["no_temp_call"], ["climate", "set_hvac_mode", {"entity_id": "climate.main", "hvac_mode": "off"}])
    eq("mode buttons disabled when unavailable", res2["no_temp_unavailable"], True)
    eq("no temperature control, entity missing: renders empty without error", res2["no_temp_missing"], 0)
    eq("editor top fields", res2["top"], ["entity", "primary_temperature_entity", "secondary_temperature_entity", "primary_name", "secondary_name"])
    eq("editor groups", res2["groups"], [
        ["content", "Content", True, ["primary_temperature_icon", "secondary_temperature_icon", "primary_temperature_icon_entity", "secondary_temperature_icon_entity"]],
        ["features", "Features", True, ["show_header", "show_graph", "show_controls", "show_state", "show_temperature_control", "show_units", "hvac_modes", "control_entities"]],
        ["graph", "Graph", True, ["hours_to_show", "points_per_hour", "update_interval", "separate_axes", "fill", "smoothing", "animate", "animation_duration"]],
        ["appearance", "Appearance", True, ["temperature_size", "transparent", "height", "line_width", "border_radius"]],
        ["colors", "Colors", True, ["primary_color", "secondary_color", "mode_colors", "primary_color_thresholds", "secondary_color_thresholds"]],
        ["interactions", "Interactions", True, ["header_tap_action", "graph_tap_action", "control_tap_action"]],
    ])
    eq("editor labels", res2["labels"], ["Thermostat", "Fill under the lines", "Show the temperatures", "Colors per HVAC mode", "Controls tap action", "Nothing known"])
    eq("editor help text where useful", res2["help"], [True, True])
    eq("preview enabled", res2["preview"], True)
    eq("preview uses the first thermostat, preferring one with a temperature", [res2["stubs"]["first"], res2["stubs"]["withTemp"]], [{"entity": "climate.a"}, {"entity": "climate.b"}])
    eq("preview without thermostats keeps the empty entity", [res2["stubs"]["none"], res2["stubs"]["nohass"]], [{"entity": ""}] * 2)
    return failures


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 520, "height": 800})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
        await page.route("http://x.test/", lambda r: r.fulfill(body=HTML, content_type="text/html"))
        await page.goto("http://x.test/")
        await page.add_script_tag(content=JS)
        res = await page.evaluate(EVALUATE)
        res2 = await page.evaluate(EVALUATE2)
        res3 = await page.evaluate(EVALUATE3)
        await browser.close()
    failures = check(res, errs, res2) + check3(res3)
    for f in failures:
        print("FAIL", f)
    print("OK" if not failures else f"{len(failures)} failure(s)")
    return 1 if failures else 0


sys.exit(asyncio.run(main()))
