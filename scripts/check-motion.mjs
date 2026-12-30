import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the real carousel handlers without running a browser or sending data.
const source=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const hero=source.slice(source.indexOf('// Keep the current photo'),source.indexOf('const kilnCards='));
const arc=source.slice(source.indexOf('const arcStage='),source.indexOf('/* Um toque abre'));
assert.ok(hero.includes('syncHeroMotionControl')&&arc.includes('syncArcMotion'));
class Element {
  constructor(){this.attrs={};this.listeners={};this.style={};this.dataset={};this.classList={toggle(){}};this.children=[];this.disabled=false}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
  setAttribute(name,value){this.attrs[name]=String(value)}
  getAttribute(name){return this.attrs[name]??null}
  append(child){this.children.push(child)}
  click(){if(!this.disabled)for(const fn of this.listeners.click||[])fn({})}
  remove(){}
}
const heroContent=new Element(),heroSlides=new Element(),arcStage=new Element(),arcPause=new Element();
const cards=[new Element(),new Element(),new Element()];
const slides=[new Element(),new Element()];
const elements={'.hero-content':heroContent,'.hero-slides':heroSlides,'.arc-stage':arcStage,'#arc-pause':arcPause,'#arc-prev':new Element(),'#arc-next':new Element()};
const doc={hidden:false,querySelector:key=>elements[key]||null,querySelectorAll:key=>key==='.hero-slide'?slides:key==='.arc-card'?cards:[],createElement:()=>new Element(),addEventListener(){}};
const listeners={};
const windowMock={innerWidth:1024,dcasAccessibility:{reduceMotion:false},addEventListener(name,fn){(listeners[name]??=[]).push(fn)}};
const motionQuery={matches:false,listeners:[],addEventListener(name,fn){if(name==='change')this.listeners.push(fn)}};
let frame=0;
const context=vm.createContext({document:doc,window:windowMock,motionQuery,shouldReduceMotion:()=>motionQuery.matches||windowMock.dcasAccessibility.reduceMotion,watchSection:(_element,callback)=>callback(true),matchMedia:()=>({addEventListener(){}}),requestAnimationFrame:()=>++frame,cancelAnimationFrame(){},setTimeout:()=>1,clearTimeout(){}});
vm.runInContext(hero+'\n'+arc,context);
const heroButton=heroContent.children[0];
const pressed=button=>button.getAttribute('aria-pressed');
const reduced=value=>{windowMock.dcasAccessibility.reduceMotion=value;for(const fn of listeners['dcas:motionchange']||[])fn({detail:{reduced:value}})};
const systemReduced=value=>{motionQuery.matches=value;for(const fn of motionQuery.listeners)fn({matches:value})};

assert.equal(pressed(heroButton),'false');assert.equal(pressed(arcPause),'false');
reduced(true);assert.equal(pressed(heroButton),'true');assert.equal(pressed(arcPause),'true');assert.equal(heroButton.disabled,true);assert.equal(arcPause.disabled,true);
reduced(false);assert.equal(pressed(heroButton),'false');assert.equal(pressed(arcPause),'false');assert.equal(heroButton.disabled,false);assert.equal(arcPause.disabled,false);
heroButton.click();arcPause.click();reduced(true);reduced(false);assert.equal(pressed(heroButton),'true');assert.equal(pressed(arcPause),'true');
heroButton.click();arcPause.click();systemReduced(true);reduced(true);reduced(false);assert.equal(heroButton.disabled,true);assert.equal(arcPause.disabled,true);
systemReduced(false);assert.equal(pressed(heroButton),'false');assert.equal(pressed(arcPause),'false');
console.log('Movimento: redução, retomada, pausas manuais e preferência do sistema: OK.');
