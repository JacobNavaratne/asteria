var v={red:"#ec3750",orange:"#ff8c37",yellow:"#f1c40f",green:"#33d6a6",cyan:"#5bc0de",blue:"#338eda",purple:"#a633d6",gray:"#8492a6",ink:"#17171d",ink2:"#2e1719",paper:"#ffffff",cream:"#fff6eb",black:"#000000",redDark:"#be1e3a",redLight:"#ff5c72"},oe={light:{background:v.paper,foreground:v.ink,surface:"#f9fafc",surfaceHover:"#f1f2f5",border:"rgba(0, 0, 0, 0.08)",muted:"rgba(23, 23, 29, 0.7)",navBg:"rgba(255, 255, 255, 0.82)",redText:v.redDark,shadowPopover:"0 8px 32px rgba(0, 0, 0, 0.13)"},dark:{background:v.ink,foreground:v.cream,surface:"#1f1f27",surfaceHover:"#2a2a33",border:"rgba(255, 255, 255, 0.08)",muted:"rgba(255, 246, 235, 0.7)",navBg:"rgba(23, 23, 29, 0.82)",redText:v.redLight,shadowPopover:"0 8px 32px rgba(0, 0, 0, 0.6)"}},ge={sans:'"Phantom Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',display:'Zarathustra, "Iowan Old Style", Georgia, serif',mono:'ui-monospace, "SF Mono", "Roboto Mono", Menlo, Consolas, monospace'},bt={thin:100,light:300,book:350,regular:400,medium:500,semibold:600,bold:700},be={xs:"0.8rem",sm:"1rem",md:"1.125rem",body:"1.25rem",lg:"1.5rem",xl:"2rem",heading:"2.5rem",title:"clamp(2.2rem, 4vw, 3.4rem)",display:"clamp(3.25rem, 12vw, 5.625rem)"},vt={display:0.92,heading:1,snug:1.2,normal:1.5,prose:1.7},yt={display:"-0.02em",normal:"0",kicker:"0.26em"},xt={0:"0",1:"4px",2:"8px",3:"12px",4:"16px",5:"20px",6:"24px",8:"32px",10:"40px",12:"48px",16:"64px",20:"80px",32:"128px"},ve={sm:"6px",md:"8px",photo:"10px",lg:"12px",card:"16px",xl:"24px","2xl":"28px",pill:"9999px"},ye={card:"0 2px 16px rgba(0, 0, 0, 0.1)",raised:"0 20px 50px rgba(91, 52, 18, 0.08)",photo:"0 4px 20px rgba(0, 0, 0, 0.18)",pill:"0 10px 28px rgba(23, 23, 29, 0.08)",glow:"0 5px 16px rgba(236, 55, 80, 0.4)",offset:"2px 2px 0 #000",sticker:"0 2px 4px rgba(0, 0, 0, 0.12)",stickerHover:"0 8px 16px rgba(0, 0, 0, 0.28)",focus:"0 0 0 3px rgba(236, 55, 80, 0.25)"},wt={brand:`linear-gradient(90deg, ${v.red} 0%, ${v.orange} 100%)`,brandDeep:"linear-gradient(90deg, #b3203d 0%, #d96b1d 100%)",rainbow:`repeating-linear-gradient(105deg, ${v.red} 0%, ${v.orange} 16%, ${v.yellow} 32%, ${v.green} 48%, ${v.blue} 64%, ${v.purple} 80%, ${v.red} 100%)`,ink:`linear-gradient(135deg, ${v.ink} 0%, ${v.ink2} 45%, ${v.red} 100%)`,redWash:"linear-gradient(180deg, rgba(236, 55, 80, 0.04) 60%, rgba(236, 55, 80, 0.4) 100%)"},xe={out:"cubic-bezier(0.23, 1, 0.32, 1)",playful:"cubic-bezier(0.25, 0.46, 0.45, 0.94)",standard:"ease"},_t={fast:"150ms",base:"200ms",medium:"300ms",slow:"400ms"},kt={sm:640,md:768,lg:1024,xl:1200},F={maxWidth:"1200px",proseWidth:"800px",navHeight:"80px",gutter:"clamp(16px, 6vw, 80px)",sectionY:"clamp(80px, 12vw, 160px)"},mi={palette:v,colors:oe,fonts:ge,fontWeights:bt,fontSizes:be,lineHeights:vt,letterSpacings:yt,space:xt,radii:ve,shadows:ye,gradients:wt,easings:xe,durations:_t,breakpoints:kt,layout:F},se=(e)=>e.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),gi=(e)=>`var(--hc-${se(e)})`,k=(e,t)=>Object.entries(t).map(([r,i])=>`  --hc-${e}${se(r)}: ${i};`),gt=(e)=>k("",{...e}),yr=()=>[...k("",v),...k("font-",ge),...k("weight-",bt),...k("text-",be),...k("leading-",vt),...k("tracking-",yt),...k("space-",xt),...k("radius-",ve),...k("shadow-",ye),...k("gradient-",wt),...k("ease-",xe),...k("duration-",_t),...k("",{maxWidth:F.maxWidth,proseWidth:F.proseWidth,navHeight:F.navHeight,gutter:F.gutter,sectionY:F.sectionY})],$t=()=>{let e=gt(oe.light),t=gt(oe.dark);return["/* @hackclub/tokens — generated, do not edit */",":root {",...yr(),"}","",':root, [data-theme="light"], .hc-light {',...e,"  color-scheme: light;","}","","@media (prefers-color-scheme: dark) {",'  :root:not([data-theme="light"]):not(.light) {',...t.map((r)=>`  ${r}`),"    color-scheme: dark;","  }","}","",':root.dark, :root[data-theme="dark"], [data-theme="dark"], .hc-dark {',...t,"  color-scheme: dark;","}",""].join(`
`)},bi=()=>{let e=(t,r,i)=>r.map((o)=>`  --${t}-${se(o)}: var(--hc-${i(se(o))});`);return['/* @hackclub/tokens — Tailwind CSS v4 theme. Import after "tailwindcss". */','@import "./tokens.css";',"","@theme inline {",...e("color-hc",Object.keys(v),(t)=>t),...e("color-hc",Object.keys(oe.light).filter((t)=>t!=="shadowPopover"),(t)=>t),...e("font",Object.keys(ge),(t)=>`font-${t}`),...e("text",Object.keys(be),(t)=>`text-${t}`),...e("radius",Object.keys(ve),(t)=>`radius-${t}`),...e("shadow",[...Object.keys(ye),"popover"],(t)=>`shadow-${t}`),...e("ease",Object.keys(xe),(t)=>`ease-${t}`),...Object.entries(kt).map(([t,r])=>`  --breakpoint-${t}: ${r/16}rem;`),"}",""].join(`
`)};var ae=globalThis,we=ae.ShadowRoot&&(ae.ShadyCSS===void 0||ae.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,_e=Symbol(),Et=new WeakMap;class ke{constructor(e,t,r){if(this._$cssResult$=!0,r!==_e)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this._strings=t}get styleSheet(){let e=this._styleSheet,t=this._strings;if(we&&e===void 0){let r=t!==void 0&&t.length===1;if(r)e=Et.get(t);if(e===void 0){if((this._styleSheet=e=new CSSStyleSheet).replaceSync(this.cssText),r)Et.set(t,e)}}return e}toString(){return this.cssText}}var xr=(e)=>{if(e._$cssResult$===!0)return e.cssText;else if(typeof e==="number")return e;else throw Error(`Value passed to 'css' function must be a 'css' function result: ${e}. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)},wr=(e)=>new ke(typeof e==="string"?e:String(e),void 0,_e),d=(e,...t)=>{let r=e.length===1?e[0]:t.reduce((i,o,s)=>i+xr(o)+e[s+1],e[0]);return new ke(r,e,_e)},St=(e,t)=>{if(we)e.adoptedStyleSheets=t.map((r)=>r instanceof CSSStyleSheet?r:r.styleSheet);else for(let r of t){let i=document.createElement("style"),o=ae.litNonce;if(o!==void 0)i.setAttribute("nonce",o);i.textContent=r.cssText,e.appendChild(i)}},_r=(e)=>{let t="";for(let r of e.cssRules)t+=r.cssText;return wr(t)},$e=we?(e)=>e:(e)=>e instanceof CSSStyleSheet?_r(e):e;var{is:kr,defineProperty:$r,getOwnPropertyDescriptor:Ct,getOwnPropertyNames:Er,getOwnPropertySymbols:Sr,getPrototypeOf:Tt}=Object,Cr=!1,E=globalThis;if(Cr)E.customElements??=customElements;var S=!0,M,Pt=E.trustedTypes,Tr=Pt?Pt.emptyScript:"",Ot=S?E.reactiveElementPolyfillSupportDevMode:E.reactiveElementPolyfillSupport;if(S)E.litIssuedWarnings??=new Set,M=(e,t)=>{if(t+=` See https://lit.dev/msg/${e} for more information.`,!E.litIssuedWarnings.has(t)&&!E.litIssuedWarnings.has(e))console.warn(t),E.litIssuedWarnings.add(t)},queueMicrotask(()=>{if(M("dev-mode","Lit is in dev mode. Not recommended for production!"),E.ShadyDOM?.inUse&&Ot===void 0)M("polyfill-support-missing","Shadow DOM is being polyfilled via `ShadyDOM` but the `polyfill-support` module has not been loaded.")});var Pr=S?(e)=>{if(!E.emitLitDebugLogEvents)return;E.dispatchEvent(new CustomEvent("lit-debug",{detail:e}))}:void 0,q=(e,t)=>e,Ee={toAttribute(e,t){switch(t){case Boolean:e=e?Tr:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e);break}return e},fromAttribute(e,t){let r=e;switch(t){case Boolean:r=e!==null;break;case Number:r=e===null?null:Number(e);break;case Object:case Array:try{r=JSON.parse(e)}catch(i){r=null}break}return r}},Nt=(e,t)=>!kr(e,t),Mt={attribute:!0,type:String,converter:Ee,reflect:!1,useDefault:!1,hasChanged:Nt};Symbol.metadata??=Symbol("metadata");E.litPropertyMetadata??=new WeakMap;class C extends HTMLElement{static addInitializer(e){this.__prepare(),(this._initializers??=[]).push(e)}static get observedAttributes(){return this.finalize(),this.__attributeToPropertyMap&&[...this.__attributeToPropertyMap.keys()]}static createProperty(e,t=Mt){if(t.state)t.attribute=!1;if(this.__prepare(),this.prototype.hasOwnProperty(e))t=Object.create(t),t.wrapped=!0;if(this.elementProperties.set(e,t),!t.noAccessor){let r=S?Symbol.for(`${String(e)} (@property() cache)`):Symbol(),i=this.getPropertyDescriptor(e,r,t);if(i!==void 0)$r(this.prototype,e,i)}}static getPropertyDescriptor(e,t,r){let{get:i,set:o}=Ct(this.prototype,e)??{get(){return this[t]},set(s){this[t]=s}};if(S&&i==null){if("value"in(Ct(this.prototype,e)??{}))throw Error(`Field ${JSON.stringify(String(e))} on ${this.name} was declared as a reactive property but it's actually declared as a value on the prototype. Usually this is due to using @property or @state on a method.`);M("reactive-property-without-getter",`Field ${JSON.stringify(String(e))} on ${this.name} was declared as a reactive property but it does not have a getter. This will be an error in a future version of Lit.`)}return{get:i,set(s){let n=i?.call(this);o?.call(this,s),this.requestUpdate(e,n,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Mt}static __prepare(){if(this.hasOwnProperty(q("elementProperties",this)))return;let e=Tt(this);if(e.finalize(),e._initializers!==void 0)this._initializers=[...e._initializers];this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(q("finalized",this)))return;if(this.finalized=!0,this.__prepare(),this.hasOwnProperty(q("properties",this))){let t=this.properties,r=[...Er(t),...Sr(t)];for(let i of r)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[r,i]of t)this.elementProperties.set(r,i)}this.__attributeToPropertyMap=new Map;for(let[t,r]of this.elementProperties){let i=this.__attributeNameForProperty(t,r);if(i!==void 0)this.__attributeToPropertyMap.set(i,t)}if(this.elementStyles=this.finalizeStyles(this.styles),S){if(this.hasOwnProperty("createProperty"))M("no-override-create-property","Overriding ReactiveElement.createProperty() is deprecated. The override will not be called with standard decorators");if(this.hasOwnProperty("getPropertyDescriptor"))M("no-override-get-property-descriptor","Overriding ReactiveElement.getPropertyDescriptor() is deprecated. The override will not be called with standard decorators")}}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let i of r)t.unshift($e(i))}else if(e!==void 0)t.push($e(e));return t}static __attributeNameForProperty(e,t){let r=t.attribute;return r===!1?void 0:typeof r==="string"?r:typeof e==="string"?e.toLowerCase():void 0}constructor(){super();this.__instanceProperties=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this.__reflectingProperty=null,this.__initialize()}__initialize(){this.__updatePromise=new Promise((e)=>this.enableUpdating=e),this._$changedProperties=new Map,this.__saveInstanceProperties(),this.requestUpdate(),this.constructor._initializers?.forEach((e)=>e(this))}addController(e){if((this.__controllers??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected)e.hostConnected?.()}removeController(e){this.__controllers?.delete(e)}__saveInstanceProperties(){let e=new Map,t=this.constructor.elementProperties;for(let r of t.keys())if(this.hasOwnProperty(r))e.set(r,this[r]),delete this[r];if(e.size>0)this.__instanceProperties=e}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return St(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this.__controllers?.forEach((e)=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this.__controllers?.forEach((e)=>e.hostDisconnected?.())}attributeChangedCallback(e,t,r){this._$attributeToProperty(e,r)}__propertyToAttribute(e,t){let i=this.constructor.elementProperties.get(e),o=this.constructor.__attributeNameForProperty(e,i);if(o!==void 0&&i.reflect===!0){let n=(i.converter?.toAttribute!==void 0?i.converter:Ee).toAttribute(t,i.type);if(S&&this.constructor.enabledWarnings.includes("migration")&&n===void 0)M("undefined-attribute-value",`The attribute value for the ${e} property is undefined on element ${this.localName}. The attribute will be removed, but in the previous version of \`ReactiveElement\`, the attribute would not have changed.`);if(this.__reflectingProperty=e,n==null)this.removeAttribute(o);else this.setAttribute(o,n);this.__reflectingProperty=null}}_$attributeToProperty(e,t){let r=this.constructor,i=r.__attributeToPropertyMap.get(e);if(i!==void 0&&this.__reflectingProperty!==i){let o=r.getPropertyOptions(i),s=typeof o.converter==="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:Ee;this.__reflectingProperty=i;let n=s.fromAttribute(t,o.type);this[i]=n??this.__defaultValues?.get(i)??n,this.__reflectingProperty=null}}requestUpdate(e,t,r,i=!1,o){if(e!==void 0){if(S&&e instanceof Event)M("","The requestUpdate() method was called with an Event as the property name. This is probably a mistake caused by binding this.requestUpdate as an event listener. Instead bind a function that will call it with no arguments: () => this.requestUpdate()");let s=this.constructor;if(i===!1)o=this[e];if(r??=s.getPropertyOptions(e),(r.hasChanged??Nt)(o,t)||r.useDefault&&r.reflect&&o===this.__defaultValues?.get(e)&&!this.hasAttribute(s.__attributeNameForProperty(e,r)))this._$changeProperty(e,t,r);else return}if(this.isUpdatePending===!1)this.__updatePromise=this.__enqueueUpdate()}_$changeProperty(e,t,{useDefault:r,reflect:i,wrapped:o},s){if(r&&!(this.__defaultValues??=new Map).has(e)){if(this.__defaultValues.set(e,s??t??this[e]),o!==!0||s!==void 0)return}if(!this._$changedProperties.has(e)){if(!this.hasUpdated&&!r)t=void 0;this._$changedProperties.set(e,t)}if(i===!0&&this.__reflectingProperty!==e)(this.__reflectingProperties??=new Set).add(e)}async __enqueueUpdate(){this.isUpdatePending=!0;try{await this.__updatePromise}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();if(e!=null)await e;return!this.isUpdatePending}scheduleUpdate(){let e=this.performUpdate();if(S&&this.constructor.enabledWarnings.includes("async-perform-update")&&typeof e?.then==="function")M("async-perform-update",`Element ${this.localName} returned a Promise from performUpdate(). This behavior is deprecated and will be removed in a future version of ReactiveElement.`);return e}performUpdate(){if(!this.isUpdatePending)return;if(Pr?.({kind:"update"}),!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),S){let o=[...this.constructor.elementProperties.keys()].filter((s)=>this.hasOwnProperty(s)&&(s in Tt(this)));if(o.length)throw Error(`The following properties on element ${this.localName} will not trigger updates as expected because they are set using class fields: ${o.join(", ")}. Native class fields and some compiled output will overwrite accessors used for detecting changes. See https://lit.dev/msg/class-field-shadowing for more information.`)}if(this.__instanceProperties){for(let[i,o]of this.__instanceProperties)this[i]=o;this.__instanceProperties=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[i,o]of r){let{wrapped:s}=o,n=this[i];if(s===!0&&!this._$changedProperties.has(i)&&n!==void 0)this._$changeProperty(i,void 0,o,n)}}let e=!1,t=this._$changedProperties;try{if(e=this.shouldUpdate(t),e)this.willUpdate(t),this.__controllers?.forEach((r)=>r.hostUpdate?.()),this.update(t);else this.__markUpdated()}catch(r){throw e=!1,this.__markUpdated(),r}if(e)this._$didUpdate(t)}willUpdate(e){}_$didUpdate(e){if(this.__controllers?.forEach((t)=>t.hostUpdated?.()),!this.hasUpdated)this.hasUpdated=!0,this.firstUpdated(e);if(this.updated(e),S&&this.isUpdatePending&&this.constructor.enabledWarnings.includes("change-in-update"))M("change-in-update",`Element ${this.localName} scheduled an update (generally because a property was set) after an update completed, causing a new update to be scheduled. This is inefficient and should be avoided unless the next update can only be scheduled as a side effect of the previous update.`)}__markUpdated(){this._$changedProperties=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this.__updatePromise}shouldUpdate(e){return!0}update(e){this.__reflectingProperties&&=this.__reflectingProperties.forEach((t)=>this.__propertyToAttribute(t,this[t])),this.__markUpdated()}updated(e){}firstUpdated(e){}}C.elementStyles=[];C.shadowRootOptions={mode:"open"};C[q("elementProperties",C)]=new Map;C[q("finalized",C)]=new Map;Ot?.({ReactiveElement:C});if(S){C.enabledWarnings=["change-in-update","async-perform-update"];let e=function(t){if(!t.hasOwnProperty(q("enabledWarnings",t)))t.enabledWarnings=t.enabledWarnings.slice()};C.enableWarning=function(t){if(e(this),!this.enabledWarnings.includes(t))this.enabledWarnings.push(t)},C.disableWarning=function(t){e(this);let r=this.enabledWarnings.indexOf(t);if(r>=0)this.enabledWarnings.splice(r,1)}}(E.reactiveElementVersions??=[]).push("2.1.2");if(S&&E.reactiveElementVersions.length>1)queueMicrotask(()=>{M("multiple-versions","Multiple versions of Lit loaded. Loading multiple versions is not recommended.")});var T=globalThis,f=(e)=>{if(!T.emitLitDebugLogEvents)return;T.dispatchEvent(new CustomEvent("lit-debug",{detail:e}))},Mr=0,ee;T.litIssuedWarnings??=new Set,ee=(e,t)=>{if(t+=e?` See https://lit.dev/msg/${e} for more information.`:"",!T.litIssuedWarnings.has(t)&&!T.litIssuedWarnings.has(e))console.warn(t),T.litIssuedWarnings.add(t)},queueMicrotask(()=>{ee("dev-mode","Lit is in dev mode. Not recommended for production!")});var O=T.ShadyDOM?.inUse&&T.ShadyDOM?.noPatch===!0?T.ShadyDOM.wrap:(e)=>e,ne=T.trustedTypes,zt=ne?ne.createPolicy("lit-html",{createHTML:(e)=>e}):void 0,Or=(e)=>e,he=(e,t,r)=>Or,Nr=(e)=>{if(B!==he)throw Error("Attempted to overwrite existing lit-html security policy. setSanitizeDOMValueFactory should be called at most once.");B=e},zr=()=>{B=he},Me=(e,t,r)=>B(e,t,r),Oe="$lit$",A=`lit$${Math.random().toFixed(9).slice(2)}$`,Ne="?"+A,Ar=`<${Ne}>`,I=document,te=()=>I.createComment(""),re=(e)=>e===null||typeof e!="object"&&typeof e!="function",ze=Array.isArray,Ut=(e)=>ze(e)||typeof e?.[Symbol.iterator]==="function",Se=`[ 	
\f\r]`,Dr=`[^ 	
\f\r"'\`<>=]`,Rr=`[^\\s"'>=/]`,J=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,At=1,Ce=2,Lr=3,Dt=/-->/g,Rt=/>/g,L=new RegExp(`>|${Se}(?:(${Rr}+)(${Se}*=${Se}*(?:${Dr}|("|')|))|$)`,"g"),Vr=0,Lt=1,Hr=2,Vt=3,Te=/'/g,Pe=/"/g,It=/^(?:script|style|textarea|title)$/i,Bt=1,le=2,ce=3,Ae=1,de=2,Ur=3,Ir=4,Br=5,De=6,Wr=7,Re=(e)=>(t,...r)=>{if(t.some((i)=>i===void 0))console.warn(`Some template strings are undefined.
This is probably caused by illegal octal escape sequences.`);if(r.some((i)=>i?._$litStatic$))ee("",`Static values 'literal' or 'unsafeStatic' cannot be used as values to non-static templates.
Please use the static 'html' tag function. See https://lit.dev/docs/templates/expressions/#static-expressions`);return{["_$litType$"]:e,strings:t,values:r}},a=Re(Bt),N=Re(le),Wt=Re(ce),_=Symbol.for("lit-noChange"),l=Symbol.for("lit-nothing"),Ht=new WeakMap,U=I.createTreeWalker(I,129),B=he;function jt(e,t){if(!ze(e)||!e.hasOwnProperty("raw")){let r="invalid template strings array";throw r=`
          Internal Error: expected template strings to be an array
          with a 'raw' field. Faking a template strings array by
          calling html or svg like an ordinary function is effectively
          the same as calling unsafeHtml and can lead to major security
          issues, e.g. opening your code up to XSS attacks.
          If you're using the html or svg tagged template functions normally
          and still seeing this error, please file a bug at
          https://github.com/lit/lit/issues/new?template=bug_report.md
          and include information about your build tooling, if any.
        `.trim().replace(/\n */g,`
`),Error(r)}return zt!==void 0?zt.createHTML(t):t}var Yt=(e,t)=>{let r=e.length-1,i=[],o=t===le?"<svg>":t===ce?"<math>":"",s,n=J;for(let b=0;b<r;b++){let P=e[b],g=-1,x,R=0,w;while(R<P.length){if(n.lastIndex=R,w=n.exec(P),w===null)break;if(R=n.lastIndex,n===J){if(w[At]==="!--")n=Dt;else if(w[At]!==void 0)n=Rt;else if(w[Ce]!==void 0){if(It.test(w[Ce]))s=new RegExp(`</${w[Ce]}`,"g");n=L}else if(w[Lr]!==void 0)throw Error("Bindings in tag names are not supported. Please use static templates instead. See https://lit.dev/docs/templates/expressions/#static-expressions")}else if(n===L)if(w[Vr]===">")n=s??J,g=-1;else if(w[Lt]===void 0)g=-2;else g=n.lastIndex-w[Hr].length,x=w[Lt],n=w[Vt]===void 0?L:w[Vt]==='"'?Pe:Te;else if(n===Pe||n===Te)n=L;else if(n===Dt||n===Rt)n=J;else n=L,s=void 0}console.assert(g===-1||n===L||n===Te||n===Pe,"unexpected parse state B");let H=n===L&&e[b+1].startsWith("/>")?" ":"";o+=n===J?P+Ar:g>=0?(i.push(x),P.slice(0,g)+Oe+P.slice(g))+A+H:P+A+(g===-2?b:H)}let u=o+(e[r]||"<?>")+(t===le?"</svg>":t===ce?"</math>":"");return[jt(e,u),i]};class ie{constructor({strings:e,["_$litType$"]:t},r){this.parts=[];let i,o=0,s=0,n=e.length-1,u=this.parts,[b,P]=Yt(e,t);if(this.el=ie.createElement(b,r),U.currentNode=this.el.content,t===le||t===ce){let g=this.el.content.firstChild;g.replaceWith(...g.childNodes)}while((i=U.nextNode())!==null&&u.length<n){if(i.nodeType===1){{let g=i.localName;if(/^(?:textarea|template)$/i.test(g)&&i.innerHTML.includes(A)){let x=`Expressions are not supported inside \`${g}\` elements. See https://lit.dev/msg/expression-in-${g} for more information.`;if(g==="template")throw Error(x);else ee("",x)}}if(i.hasAttributes()){for(let g of i.getAttributeNames())if(g.endsWith(Oe)){let x=P[s++],w=i.getAttribute(g).split(A),H=/([.?@])?(.*)/.exec(x);u.push({type:Ae,index:o,name:H[2],strings:w,ctor:H[1]==="."?Ve:H[1]==="?"?He:H[1]==="@"?Ue:G}),i.removeAttribute(g)}else if(g.startsWith(A))u.push({type:De,index:o}),i.removeAttribute(g)}if(It.test(i.tagName)){let g=i.textContent.split(A),x=g.length-1;if(x>0){i.textContent=ne?ne.emptyScript:"";for(let R=0;R<x;R++)i.append(g[R],te()),U.nextNode(),u.push({type:de,index:++o});i.append(g[x],te())}}}else if(i.nodeType===8)if(i.data===Ne)u.push({type:de,index:o});else{let x=-1;while((x=i.data.indexOf(A,x+1))!==-1)u.push({type:Wr,index:o}),x+=A.length-1}o++}if(P.length!==s)throw Error('Detected duplicate attribute bindings. This occurs if your template has duplicate attributes on an element tag. For example "<input ?disabled=${true} ?disabled=${false}>" contains a duplicate "disabled" attribute. The error was detected in the following template: \n`'+e.join("${...}")+"`");f&&f({kind:"template prep",template:this,clonableTemplate:this.el,parts:this.parts,strings:e})}static createElement(e,t){let r=I.createElement("template");return r.innerHTML=e,r}}function W(e,t,r=e,i){if(t===_)return t;let o=i!==void 0?r.__directives?.[i]:r.__directive,s=re(t)?void 0:t._$litDirective$;if(o?.constructor!==s){if(o?._$notifyDirectiveConnectionChanged?.(!1),s===void 0)o=void 0;else o=new s(e),o._$initialize(e,r,i);if(i!==void 0)(r.__directives??=[])[i]=o;else r.__directive=o}if(o!==void 0)t=W(e,o._$resolve(e,t.values),o,i);return t}class Le{constructor(e,t){this._$parts=[],this._$disconnectableChildren=void 0,this._$template=e,this._$parent=t}get parentNode(){return this._$parent.parentNode}get _$isConnected(){return this._$parent._$isConnected}_clone(e){let{el:{content:t},parts:r}=this._$template,i=(e?.creationScope??I).importNode(t,!0);U.currentNode=i;let o=U.nextNode(),s=0,n=0,u=r[0];while(u!==void 0){if(s===u.index){let b;if(u.type===de)b=new Z(o,o.nextSibling,this,e);else if(u.type===Ae)b=new u.ctor(o,u.name,u.strings,this,e);else if(u.type===De)b=new Ie(o,this,e);this._$parts.push(b),u=r[++n]}if(s!==u?.index)o=U.nextNode(),s++}return U.currentNode=I,i}_update(e){let t=0;for(let r of this._$parts){if(r!==void 0)if(f&&f({kind:"set part",part:r,value:e[t],valueIndex:t,values:e,templateInstance:this}),r.strings!==void 0)r._$setValue(e,r,t),t+=r.strings.length-2;else r._$setValue(e[t]);t++}}}class Z{get _$isConnected(){return this._$parent?._$isConnected??this.__isConnected}constructor(e,t,r,i){this.type=de,this._$committedValue=l,this._$disconnectableChildren=void 0,this._$startNode=e,this._$endNode=t,this._$parent=r,this.options=i,this.__isConnected=i?.isConnected??!0,this._textSanitizer=void 0}get parentNode(){let e=O(this._$startNode).parentNode,t=this._$parent;if(t!==void 0&&e?.nodeType===11)e=t.parentNode;return e}get startNode(){return this._$startNode}get endNode(){return this._$endNode}_$setValue(e,t=this){if(this.parentNode===null)throw Error("This `ChildPart` has no `parentNode` and therefore cannot accept a value. This likely means the element containing the part was manipulated in an unsupported way outside of Lit's control such that the part's marker nodes were ejected from DOM. For example, setting the element's `innerHTML` or `textContent` can do this.");if(e=W(this,e,t),re(e)){if(e===l||e==null||e===""){if(this._$committedValue!==l)f&&f({kind:"commit nothing to child",start:this._$startNode,end:this._$endNode,parent:this._$parent,options:this.options}),this._$clear();this._$committedValue=l}else if(e!==this._$committedValue&&e!==_)this._commitText(e)}else if(e._$litType$!==void 0)this._commitTemplateResult(e);else if(e.nodeType!==void 0){if(this.options?.host===e){this._commitText("[probable mistake: rendered a template's host in itself (commonly caused by writing ${this} in a template]"),console.warn("Attempted to render the template host",e,"inside itself. This is almost always a mistake, and in dev mode ","we render some warning text. In production however, we'll ","render it, which will usually result in an error, and sometimes ","in the element disappearing from the DOM.");return}this._commitNode(e)}else if(Ut(e))this._commitIterable(e);else this._commitText(e)}_insert(e){return O(O(this._$startNode).parentNode).insertBefore(e,this._$endNode)}_commitNode(e){if(this._$committedValue!==e){if(this._$clear(),B!==he){let t=this._$startNode.parentNode?.nodeName;if(t==="STYLE"||t==="SCRIPT"){let r="Forbidden";if(t==="STYLE")r="Lit does not support binding inside style nodes. This is a security risk, as style injection attacks can exfiltrate data and spoof UIs. Consider instead using css`...` literals to compose styles, and do dynamic styling with css custom properties, ::parts, <slot>s, and by mutating the DOM rather than stylesheets.";else r="Lit does not support binding inside script nodes. This is a security risk, as it could allow arbitrary code execution.";throw Error(r)}}f&&f({kind:"commit node",start:this._$startNode,parent:this._$parent,value:e,options:this.options}),this._$committedValue=this._insert(e)}}_commitText(e){if(this._$committedValue!==l&&re(this._$committedValue)){let t=O(this._$startNode).nextSibling;if(this._textSanitizer===void 0)this._textSanitizer=Me(t,"data","property");e=this._textSanitizer(e),f&&f({kind:"commit text",node:t,value:e,options:this.options}),t.data=e}else{let t=I.createTextNode("");if(this._commitNode(t),this._textSanitizer===void 0)this._textSanitizer=Me(t,"data","property");e=this._textSanitizer(e),f&&f({kind:"commit text",node:t,value:e,options:this.options}),t.data=e}this._$committedValue=e}_commitTemplateResult(e){let{values:t,["_$litType$"]:r}=e,i=typeof r==="number"?this._$getTemplate(e):(r.el===void 0&&(r.el=ie.createElement(jt(r.h,r.h[0]),this.options)),r);if(this._$committedValue?._$template===i)f&&f({kind:"template updating",template:i,instance:this._$committedValue,parts:this._$committedValue._$parts,options:this.options,values:t}),this._$committedValue._update(t);else{let o=new Le(i,this),s=o._clone(this.options);f&&f({kind:"template instantiated",template:i,instance:o,parts:o._$parts,options:this.options,fragment:s,values:t}),o._update(t),f&&f({kind:"template instantiated and updated",template:i,instance:o,parts:o._$parts,options:this.options,fragment:s,values:t}),this._commitNode(s),this._$committedValue=o}}_$getTemplate(e){let t=Ht.get(e.strings);if(t===void 0)Ht.set(e.strings,t=new ie(e));return t}_commitIterable(e){if(!ze(this._$committedValue))this._$committedValue=[],this._$clear();let t=this._$committedValue,r=0,i;for(let o of e){if(r===t.length)t.push(i=new Z(this._insert(te()),this._insert(te()),this,this.options));else i=t[r];i._$setValue(o),r++}if(r<t.length)this._$clear(i&&O(i._$endNode).nextSibling,r),t.length=r}_$clear(e=O(this._$startNode).nextSibling,t){this._$notifyConnectionChanged?.(!1,!0,t);while(e!==this._$endNode){let r=O(e).nextSibling;O(e).remove(),e=r}}setConnected(e){if(this._$parent===void 0)this.__isConnected=e,this._$notifyConnectionChanged?.(e);else throw Error("part.setConnected() may only be called on a RootPart returned from render().")}}class G{get tagName(){return this.element.tagName}get _$isConnected(){return this._$parent._$isConnected}constructor(e,t,r,i,o){if(this.type=Ae,this._$committedValue=l,this._$disconnectableChildren=void 0,this.element=e,this.name=t,this._$parent=i,this.options=o,r.length>2||r[0]!==""||r[1]!=="")this._$committedValue=Array(r.length-1).fill(new String),this.strings=r;else this._$committedValue=l;this._sanitizer=void 0}_$setValue(e,t=this,r,i){let o=this.strings,s=!1;if(o===void 0){if(e=W(this,e,t,0),s=!re(e)||e!==this._$committedValue&&e!==_,s)this._$committedValue=e}else{let n=e;e=o[0];let u,b;for(u=0;u<o.length-1;u++){if(b=W(this,n[r+u],t,u),b===_)b=this._$committedValue[u];if(s||=!re(b)||b!==this._$committedValue[u],b===l)e=l;else if(e!==l)e+=(b??"")+o[u+1];this._$committedValue[u]=b}}if(s&&!i)this._commitValue(e)}_commitValue(e){if(e===l)O(this.element).removeAttribute(this.name);else{if(this._sanitizer===void 0)this._sanitizer=B(this.element,this.name,"attribute");e=this._sanitizer(e??""),f&&f({kind:"commit attribute",element:this.element,name:this.name,value:e,options:this.options}),O(this.element).setAttribute(this.name,e??"")}}}class Ve extends G{constructor(){super(...arguments);this.type=Ur}_commitValue(e){if(this._sanitizer===void 0)this._sanitizer=B(this.element,this.name,"property");e=this._sanitizer(e),f&&f({kind:"commit property",element:this.element,name:this.name,value:e,options:this.options}),this.element[this.name]=e===l?void 0:e}}class He extends G{constructor(){super(...arguments);this.type=Ir}_commitValue(e){f&&f({kind:"commit boolean attribute",element:this.element,name:this.name,value:!!(e&&e!==l),options:this.options}),O(this.element).toggleAttribute(this.name,!!e&&e!==l)}}class Ue extends G{constructor(e,t,r,i,o){super(e,t,r,i,o);if(this.type=Br,this.strings!==void 0)throw Error(`A \`<${e.localName}>\` has a \`@${t}=...\` listener with invalid content. Event listeners in templates must have exactly one expression and no surrounding text.`)}_$setValue(e,t=this){if(e=W(this,e,t,0)??l,e===_)return;let r=this._$committedValue,i=e===l&&r!==l||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,o=e!==l&&(r===l||i);if(f&&f({kind:"commit event listener",element:this.element,name:this.name,value:e,options:this.options,removeListener:i,addListener:o,oldListener:r}),i)this.element.removeEventListener(this.name,this,r);if(o)this.element.addEventListener(this.name,this,e);this._$committedValue=e}handleEvent(e){if(typeof this._$committedValue==="function")this._$committedValue.call(this.options?.host??this.element,e);else this._$committedValue.handleEvent(e)}}class Ie{constructor(e,t,r){this.element=e,this.type=De,this._$disconnectableChildren=void 0,this._$parent=t,this.options=r}get _$isConnected(){return this._$parent._$isConnected}_$setValue(e){f&&f({kind:"commit to element binding",element:this.element,value:e,options:this.options}),W(this,e)}}var Ft={_boundAttributeSuffix:Oe,_marker:A,_markerMatch:Ne,_HTML_RESULT:Bt,_getTemplateHtml:Yt,_TemplateInstance:Le,_isIterable:Ut,_resolveDirective:W,_ChildPart:Z,_AttributePart:G,_BooleanAttributePart:He,_EventPart:Ue,_PropertyPart:Ve,_ElementPart:Ie},jr=T.litHtmlPolyfillSupportDevMode;jr?.(ie,Z);(T.litHtmlVersions??=[]).push("3.3.3");if(T.litHtmlVersions.length>1)queueMicrotask(()=>{ee("multiple-versions","Multiple versions of Lit loaded. Loading multiple versions is not recommended.")});var Q=(e,t,r)=>{if(t==null)throw TypeError(`The container to render into may not be ${t}`);let i=Mr++,o=r?.renderBefore??t,s=o._$litPart$;if(f&&f({kind:"begin render",id:i,value:e,container:t,options:r,part:s}),s===void 0){let n=r?.renderBefore??null;o._$litPart$=s=new Z(t.insertBefore(te(),n),n,void 0,r??{})}return s._$setValue(e),f&&f({kind:"end render",id:i,value:e,container:t,options:r,part:s}),s};Q.setSanitizer=Nr,Q.createSanitizer=Me,Q._testOnlyClearSanitizerFactoryDoNotCallOrElse=zr;var Yr=(e,t)=>e,Be=!0,D=globalThis,qt;if(Be)D.litIssuedWarnings??=new Set,qt=(e,t)=>{if(t+=` See https://lit.dev/msg/${e} for more information.`,!D.litIssuedWarnings.has(t)&&!D.litIssuedWarnings.has(e))console.warn(t),D.litIssuedWarnings.add(t)};class c extends C{constructor(){super(...arguments);this.renderOptions={host:this},this.__childPart=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();if(!this.hasUpdated)this.renderOptions.isConnected=this.isConnected;super.update(e),this.__childPart=Q(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this.__childPart?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this.__childPart?.setConnected(!1)}render(){return _}}c._$litElement$=!0;c[Yr("finalized",c)]=!0;D.litElementHydrateSupport?.({LitElement:c});var Fr=Be?D.litElementPolyfillSupportDevMode:D.litElementPolyfillSupport;Fr?.({LitElement:c});(D.litElementVersions??=[]).push("4.2.2");if(Be&&D.litElementVersions.length>1)queueMicrotask(()=>{qt("multiple-versions","Multiple versions of Lit loaded. Loading multiple versions is not recommended.")});var p=(e)=>e??l;var Zt=!1,qr=()=>{if(Zt||typeof document>"u")return;Zt=!0;let e=document.documentElement;if(getComputedStyle(e).getPropertyValue("--hc-red").trim())return;if(document.querySelector("style[data-hc-tokens]"))return;let t=document.createElement("style");t.dataset.hcTokens="",t.textContent=$t(),document.head.prepend(t)},h=(e,t)=>{if(typeof customElements>"u")return;if(qr(),!customElements.get(e))customElements.define(e,t)};var m=d`
  :host {
    box-sizing: border-box;
  }
  :host([hidden]) {
    display: none !important;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
`,y=d`
  outline: 3px solid var(--hc-orange);
  outline-offset: 2px;
`,pe=d`
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
`;var Gt=N`<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2.5 8h11m0 0L9 3.5M13.5 8 9 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,Kt=N`<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;class We extends c{static formAssociated=!0;static shadowRootOptions={...c.shadowRootOptions,delegatesFocus:!0};static properties={variant:{reflect:!0},size:{reflect:!0},href:{},target:{},rel:{},download:{},type:{},name:{},value:{},disabled:{type:Boolean,reflect:!0},arrow:{type:Boolean,reflect:!0}};#e;constructor(){super();this.variant="primary",this.size="md",this.type="submit",this.disabled=!1,this.arrow=!1,this.#e=this.attachInternals?.()}get form(){return this.#e?.form??this.closest("form")}static styles=[m,d`
      :host {
        display: inline-flex;
        vertical-align: middle;
        --hc-button-bg: var(--hc-foreground);
        --hc-button-fg: var(--hc-background);
        --hc-button-bg-hover: var(--hc-red);
        --hc-button-fg-hover: var(--hc-paper);
        --hc-button-border: transparent;
        --hc-button-height: 52px;
        --hc-button-padding: 0 36px;
        --hc-button-font-size: var(--hc-text-body);
      }
      :host([variant='red']) {
        --hc-button-bg: var(--hc-red);
        --hc-button-fg: var(--hc-paper);
        --hc-button-bg-hover: var(--hc-red);
      }
      :host([variant='secondary']) {
        --hc-button-bg: var(--hc-surface-hover);
        --hc-button-fg: var(--hc-foreground);
        --hc-button-bg-hover: var(--hc-foreground);
        --hc-button-fg-hover: var(--hc-background);
      }
      :host([variant='outline']) {
        --hc-button-bg: transparent;
        --hc-button-fg: var(--hc-foreground);
        --hc-button-border: var(--hc-foreground);
        --hc-button-bg-hover: var(--hc-foreground);
        --hc-button-fg-hover: var(--hc-background);
      }
      :host([variant='ghost']) {
        --hc-button-bg: transparent;
        --hc-button-fg: var(--hc-foreground);
        --hc-button-bg-hover: var(--hc-surface-hover);
        --hc-button-fg-hover: var(--hc-foreground);
      }
      :host([size='sm']) {
        --hc-button-height: 44px;
        --hc-button-padding: 0 20px;
        --hc-button-font-size: var(--hc-text-md);
      }
      :host([size='lg']) {
        --hc-button-height: 60px;
        --hc-button-padding: 0 44px;
        --hc-button-font-size: var(--hc-text-lg);
      }

      .control {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        min-height: var(--hc-button-height);
        padding: var(--hc-button-padding);
        border: 2px solid var(--hc-button-border);
        border-radius: var(--hc-radius-pill);
        background: var(--hc-button-bg);
        color: var(--hc-button-fg);
        font-family: var(--hc-font-sans);
        font-size: var(--hc-button-font-size);
        font-weight: 400;
        line-height: 1;
        text-decoration: none;
        white-space: nowrap;
        cursor: pointer;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        transition:
          background-color var(--hc-duration-slow) var(--hc-ease-standard),
          color var(--hc-duration-slow) var(--hc-ease-standard),
          border-color var(--hc-duration-slow) var(--hc-ease-standard),
          filter var(--hc-duration-base) var(--hc-ease-standard),
          transform var(--hc-duration-fast) var(--hc-ease-out);
      }
      .control:hover {
        background: var(--hc-button-bg-hover);
        color: var(--hc-button-fg-hover);
        border-color: var(--hc-button-bg-hover);
      }
      :host([variant='red']) .control:hover {
        filter: brightness(1.12);
      }
      :host([variant='outline']) .control:hover {
        border-color: var(--hc-button-bg-hover);
      }
      .control:active {
        transform: scale(0.98);
      }
      .control:focus-visible {
        ${y}
      }
      :host([disabled]) .control {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
      }

      .arrow {
        display: inline-flex;
        margin-left: -2px;
        transition: transform var(--hc-duration-base) var(--hc-ease-standard);
      }
      .control:hover .arrow {
        transform: translateX(5px);
      }

      ::slotted(hc-icon) {
        margin-inline: -4px;
      }

      @media (prefers-reduced-motion: reduce) {
        .control,
        .arrow {
          transition: none;
        }
        .control:hover .arrow {
          transform: none;
        }
      }
    `];#t(){if(this.disabled)return;let e=this.form;if(!e)return;if(this.type==="submit")e.requestSubmit();else if(this.type==="reset")e.reset()}render(){let e=a`<slot name="start"></slot><slot></slot
      ><slot name="end"
        >${this.arrow?a`<span class="arrow" part="arrow">${Gt}</span>`:l}</slot
      >`;if(this.href&&!this.disabled){let t=this.rel??(this.target==="_blank"?"noopener noreferrer":void 0);return a`<a
        class="control"
        part="control"
        href=${this.href}
        target=${p(this.target)}
        rel=${p(t)}
        download=${p(this.download)}
        >${e}</a
      >`}return a`<button
      class="control"
      part="control"
      type="button"
      ?disabled=${this.disabled}
      aria-disabled=${this.disabled?"true":"false"}
      @click=${this.#t}
    >
      ${e}
    </button>`}}h("hc-button",We);var z={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},V=(e)=>(...t)=>({["_$litDirective$"]:e,values:t});class j{constructor(e){}get _$isConnected(){return this._$parent._$isConnected}_$initialize(e,t,r){this.__part=e,this._$parent=t,this.__attributeIndex=r}_$resolve(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}}var Xt="important",Jt=" !"+Xt,Zr=0-Jt.length;class Qt extends j{constructor(e){super(e);if(e.type!==z.ATTRIBUTE||e.name!=="style"||e.strings?.length>2)throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.")}render(e){return Object.keys(e).reduce((t,r)=>{let i=e[r];if(i==null)return t;return r=r.includes("-")?r:r.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g,"-$&").toLowerCase(),t+`${r}:${i};`},"")}update(e,[t]){let{style:r}=e.element;if(this._previousStyleProperties===void 0)return this._previousStyleProperties=new Set(Object.keys(t)),this.render(t);for(let i of this._previousStyleProperties)if(t[i]==null)if(this._previousStyleProperties.delete(i),i.includes("-"))r.removeProperty(i);else r[i]=null;for(let i in t){let o=t[i];if(o!=null){this._previousStyleProperties.add(i);let s=typeof o==="string"&&o.endsWith(Jt);if(i.includes("-")||s)r.setProperty(i,s?o.slice(0,Zr):o,s?Xt:"");else r[i]=o}}return _}}var er=V(Qt);class je extends c{static properties={variant:{reflect:!0},href:{},target:{},image:{},interactive:{type:Boolean,reflect:!0},_hasFooter:{state:!0}};constructor(){super();this.variant="surface",this.interactive=!1,this._hasFooter=!1}static styles=[m,d`
      :host {
        display: block;
        --hc-card-padding: var(--hc-space-6);
      }
      :host([variant='raised']) {
        --hc-card-padding: var(--hc-space-8);
      }
      :host([variant='image']) {
        --hc-card-padding: var(--hc-space-8) var(--hc-space-10);
      }

      .card {
        position: relative;
        display: flex;
        flex-direction: column;
        height: 100%;
        overflow: hidden;
        border-radius: var(--hc-radius-card);
        background: var(--hc-surface);
        color: var(--hc-foreground);
        text-decoration: none;
        transition:
          transform var(--hc-duration-medium) var(--hc-ease-playful),
          box-shadow var(--hc-duration-medium) var(--hc-ease-playful);
      }
      :host([variant='raised']) .card {
        border: 1px solid var(--hc-border);
        border-radius: var(--hc-radius-2xl);
        box-shadow: var(--hc-shadow-raised);
      }
      :host([variant='outline']) .card {
        background: transparent;
        border: 1px solid var(--hc-border);
      }
      :host([variant='ink']) .card {
        background: var(--hc-ink);
        color: var(--hc-cream);
      }
      :host([variant='image']) .card {
        background-color: var(--hc-ink);
        background-size: cover;
        background-position: center;
        color: var(--hc-paper);
        isolation: isolate;
      }
      :host([variant='image']) .card::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        background: rgba(0, 0, 0, 0.6);
      }

      a.card:hover,
      :host([interactive]) .card:hover {
        transform: translateY(-4px);
        box-shadow: var(--hc-shadow-card);
      }
      a.card:focus-visible {
        ${y}
      }

      .body {
        flex: 1;
        padding: var(--hc-card-padding);
      }
      ::slotted([slot='media']) {
        display: block;
        width: 100%;
        object-fit: cover;
      }
      .footer {
        padding: 0 var(--hc-card-padding) var(--hc-card-padding);
      }
      .footer[hidden] {
        display: none;
      }

      @media (prefers-reduced-motion: reduce) {
        .card {
          transition: none;
        }
        a.card:hover,
        :host([interactive]) .card:hover {
          transform: none;
        }
      }
    `];#e(e){let t=e.target;this._hasFooter=t.assignedNodes({flatten:!0}).length>0}render(){let e=er(this.variant==="image"&&this.image?{backgroundImage:`url(${JSON.stringify(this.image)})`}:{}),t=a`<slot name="media"></slot>
      <div class="body" part="body"><slot></slot></div>
      <div class="footer" part="footer" ?hidden=${!this._hasFooter}>
        <slot name="footer" @slotchange=${this.#e}></slot>
      </div>`;return this.href?a`<a
          class="card"
          part="card"
          href=${this.href}
          target=${p(this.target)}
          rel=${p(this.target==="_blank"?"noopener noreferrer":void 0)}
          style=${e}
          >${t}</a
        >`:a`<div class="card" part="card" style=${e}>${t}</div>`}}h("hc-card",je);class Ye extends c{static properties={color:{reflect:!0},variant:{reflect:!0},pulse:{type:Boolean,reflect:!0}};constructor(){super();this.color="red",this.variant="solid",this.pulse=!1}static styles=[m,d`
      :host {
        display: inline-flex;
        vertical-align: middle;
        --c: var(--hc-red);
        --on-c: var(--hc-paper);
      }
      :host([color='orange']) {
        --c: var(--hc-orange);
        --on-c: var(--hc-ink);
      }
      :host([color='yellow']) {
        --c: var(--hc-yellow);
        --on-c: var(--hc-ink);
      }
      :host([color='green']) {
        --c: var(--hc-green);
        --on-c: var(--hc-ink);
      }
      :host([color='cyan']) {
        --c: var(--hc-cyan);
        --on-c: var(--hc-ink);
      }
      :host([color='blue']) {
        --c: var(--hc-blue);
      }
      :host([color='purple']) {
        --c: var(--hc-purple);
      }
      :host([color='muted']) {
        --c: var(--hc-gray);
      }
      :host([color='ink']) {
        --c: var(--hc-foreground);
        --on-c: var(--hc-background);
      }

      .badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 12px;
        border: 1.5px solid var(--c);
        border-radius: var(--hc-radius-pill);
        background: var(--c);
        color: var(--on-c);
        font-family: var(--hc-font-sans);
        font-size: 0.875rem;
        font-weight: 700;
        line-height: 1.2;
        white-space: nowrap;
      }
      :host([variant='soft']) .badge {
        border-color: transparent;
        background: color-mix(in srgb, var(--c) 16%, transparent);
        color: color-mix(in srgb, var(--c) 65%, var(--hc-foreground));
      }
      :host([variant='outline']) .badge {
        background: transparent;
        color: color-mix(in srgb, var(--c) 75%, var(--hc-foreground));
      }

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: currentColor;
        animation: pulse 1.6s ease-in-out infinite;
      }
      @keyframes pulse {
        50% {
          opacity: 0.4;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .dot {
          animation: none;
        }
      }
    `];render(){return a`<span class="badge" part="badge"
      >${this.pulse?a`<span class="dot" aria-hidden="true"></span>`:l}<slot></slot
    ></span>`}}h("hc-badge",Ye);var{_ChildPart:mo}=Ft,Gr=!0,go=Gr&&window.ShadyDOM?.inUse&&window.ShadyDOM?.noPatch===!0?window.ShadyDOM.wrap:(e)=>e;var tr=(e)=>e.strings===void 0;var Kr={},rr=(e,t=Kr)=>e._$committedValue=t;class ir extends j{constructor(e){super(e);if(!(e.type===z.PROPERTY||e.type===z.ATTRIBUTE||e.type===z.BOOLEAN_ATTRIBUTE))throw Error("The `live` directive is not allowed on child or event bindings");if(!tr(e))throw Error("`live` bindings can only contain a single expression")}render(e){return e}update(e,[t]){if(t===_||t===l)return t;let{element:r,name:i}=e;if(e.type===z.PROPERTY){if(t===r[i])return _}else if(e.type===z.BOOLEAN_ATTRIBUTE){if(!!t===r.hasAttribute(i))return _}else if(e.type===z.ATTRIBUTE){if(r.getAttribute(i)===String(t))return _}return rr(e),t}}var or=V(ir);var Xr=0;class Fe extends c{static formAssociated=!0;static shadowRootOptions={...c.shadowRootOptions,delegatesFocus:!0};static properties={label:{},hideLabel:{type:Boolean,attribute:"hide-label"},name:{reflect:!0},type:{},value:{},placeholder:{},autocomplete:{},inputmode:{},hint:{},error:{reflect:!0},required:{type:Boolean,reflect:!0},disabled:{type:Boolean,reflect:!0},readonly:{type:Boolean,reflect:!0},minlength:{type:Number},maxlength:{type:Number},pattern:{}};#e;#t;#r;constructor(){super();this.#t=`hc-input-${Xr++}`,this.#r="",this.type="text",this.value="",this.hideLabel=!1,this.required=!1,this.disabled=!1,this.readonly=!1,this.#e=this.attachInternals?.()}static styles=[m,pe,d`
      :host {
        display: block;
        font-family: var(--hc-font-sans);
      }
      label {
        display: block;
        margin-bottom: var(--hc-space-2);
        font-size: var(--hc-text-md);
        font-weight: 600;
      }
      input {
        display: block;
        width: 100%;
        height: 52px;
        padding: 0 24px;
        border: 0;
        border-radius: var(--hc-radius-pill);
        background: var(--hc-surface-hover);
        color: var(--hc-foreground);
        font: inherit;
        font-size: var(--hc-text-body);
        outline: none;
        transition: box-shadow var(--hc-duration-base) var(--hc-ease-standard);
      }
      input::placeholder {
        color: var(--hc-foreground);
        opacity: 0.5;
      }
      input:focus-visible {
        box-shadow: 0 0 0 3px rgba(236, 55, 80, 0.35);
      }
      :host([error]) input {
        box-shadow: 0 0 0 2px var(--hc-red);
      }
      input:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .hint,
      .error {
        margin: var(--hc-space-2) 0 0 var(--hc-space-6);
        font-size: var(--hc-text-sm);
      }
      .hint {
        color: var(--hc-muted);
      }
      .error {
        color: var(--hc-red-text);
        font-weight: 600;
      }
    `];get form(){return this.#e?.form??this.closest("form")}get validity(){return this.#e?.validity??this.#i?.validity}get validationMessage(){return this.#e?.validationMessage??this.#i?.validationMessage??""}get#i(){return this.renderRoot?.querySelector("input")??null}checkValidity(){return this.#e?.checkValidity()??this.#i?.checkValidity()??!0}reportValidity(){return this.#e?.reportValidity()??this.#i?.reportValidity()??!0}connectedCallback(){super.connectedCallback(),this.#r=this.getAttribute("value")??""}formResetCallback(){this.value=this.#r}formStateRestoreCallback(e){this.value=e}updated(){this.#e?.setFormValue(this.value),this.#o()}#o(){let e=this.#i;if(!e||!this.#e)return;if(this.error)this.#e.setValidity({customError:!0},this.error,e);else if(!e.validity.valid)this.#e.setValidity(e.validity,e.validationMessage,e);else this.#e.setValidity({})}#a(e){this.value=e.target.value}#s(){this.dispatchEvent(new Event("change",{bubbles:!0}))}render(){let e=this.error?`${this.#t}-error`:this.hint?`${this.#t}-hint`:void 0;return a`
      ${this.label?a`<label
              part="label"
              for=${this.#t}
              class=${this.hideLabel?"sr-only":""}
              >${this.label}</label
            >`:l}
      <input
        part="input"
        id=${this.#t}
        type=${this.type}
        name=${p(this.name)}
        .value=${or(this.value)}
        placeholder=${p(this.placeholder)}
        autocomplete=${p(this.autocomplete)}
        inputmode=${p(this.inputmode)}
        minlength=${p(this.minlength)}
        maxlength=${p(this.maxlength)}
        pattern=${p(this.pattern)}
        aria-label=${p(this.label?void 0:this.placeholder)}
        aria-invalid=${this.error?"true":"false"}
        aria-describedby=${p(e)}
        ?required=${this.required}
        ?disabled=${this.disabled}
        ?readonly=${this.readonly}
        @input=${this.#a}
        @change=${this.#s}
      />
      ${this.error?a`<p
              part="error"
              class="error"
              id="${this.#t}-error"
              role="alert"
            >
              ${this.error}
            </p>`:this.hint?a`<p part="hint" class="hint" id="${this.#t}-hint">
                ${this.hint}
              </p>`:l}
    `}}h("hc-input",Fe);var Jr=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;class qe extends c{static properties={action:{},method:{},name:{},label:{},placeholder:{},buttonLabel:{attribute:"button-label"},invalidMessage:{attribute:"invalid-message"},successMessage:{attribute:"success-message"},status:{reflect:!0},error:{reflect:!0}};constructor(){super();this.method="post",this.name="email",this.label="Email address",this.placeholder="orpheus@hackclub.com",this.buttonLabel="Join",this.invalidMessage="Please enter a valid email address",this.successMessage="Thanks! Check your inbox.",this.status="idle"}static styles=[m,pe,d`
      :host {
        display: block;
        max-width: 480px;
        font-family: var(--hc-font-sans);
      }
      form {
        position: relative;
      }
      input {
        display: block;
        width: 100%;
        height: clamp(48px, 12vw, 56px);
        padding: 0 120px 0 24px;
        border: 0;
        border-radius: var(--hc-radius-pill);
        background: var(--hc-surface-hover);
        color: var(--hc-foreground);
        font: inherit;
        font-size: var(--hc-text-body);
        outline: none;
        transition: box-shadow var(--hc-duration-base) var(--hc-ease-standard);
      }
      input::placeholder {
        color: var(--hc-foreground);
        opacity: 0.5;
      }
      input:focus-visible {
        box-shadow: 0 0 0 3px rgba(236, 55, 80, 0.35);
      }
      :host([error]) input {
        box-shadow: 0 0 0 2px var(--hc-red);
      }
      button {
        position: absolute;
        top: 6px;
        right: 6px;
        bottom: 6px;
        min-width: 88px;
        padding: 0 22px;
        border: 0;
        border-radius: var(--hc-radius-pill);
        background: var(--hc-foreground);
        color: var(--hc-background);
        font: inherit;
        font-size: var(--hc-text-md);
        cursor: pointer;
        transition:
          background-color var(--hc-duration-slow) var(--hc-ease-standard),
          color var(--hc-duration-slow) var(--hc-ease-standard),
          transform var(--hc-duration-fast) var(--hc-ease-out);
      }
      button:hover {
        background: var(--hc-red);
        color: var(--hc-paper);
      }
      button:active {
        transform: scale(0.97);
      }
      button:focus-visible {
        ${y}
      }
      button:disabled {
        opacity: 0.6;
        cursor: progress;
      }
      .error {
        position: absolute;
        top: calc(100% + 10px);
        left: 16px;
        z-index: 1;
        margin: 0;
        padding: 6px 12px;
        border-radius: var(--hc-radius-sm);
        background: var(--hc-red);
        color: var(--hc-paper);
        font-size: var(--hc-text-sm);
        font-weight: 600;
        white-space: nowrap;
      }
      .error::before {
        content: '';
        position: absolute;
        bottom: 100%;
        left: 18px;
        border: 6px solid transparent;
        border-bottom-color: var(--hc-red);
      }
      .success {
        display: flex;
        align-items: center;
        min-height: 52px;
        margin: 0;
        padding: 0 24px;
        border-radius: var(--hc-radius-pill);
        background: color-mix(in srgb, var(--hc-green) 18%, transparent);
        font-size: var(--hc-text-body);
      }
    `];get#e(){return this.renderRoot.querySelector("input")}#t(e){let t=this.#e.value.trim();if(!Jr.test(t)){e.preventDefault(),this.error=this.invalidMessage,this.#e.focus();return}this.error=void 0;let r=this.dispatchEvent(new CustomEvent("hc-submit",{detail:{email:t},bubbles:!0,composed:!0,cancelable:!0}));if(!this.action||!r)e.preventDefault()}#r(){if(this.error)this.error=void 0}render(){if(this.status==="success")return a`<p class="success" part="success" role="status">
        ${this.successMessage}
      </p>`;return a`<form
      part="form"
      action=${p(this.action)}
      method=${this.method}
      novalidate
      @submit=${this.#t}
    >
      <label class="sr-only" for="email">${this.label}</label>
      <input
        part="input"
        id="email"
        type="email"
        name=${this.name}
        autocomplete="email"
        inputmode="email"
        placeholder=${this.placeholder}
        aria-invalid=${this.error?"true":"false"}
        aria-describedby=${p(this.error?"error":void 0)}
        required
        @input=${this.#r}
      />
      <button
        part="button"
        type="submit"
        ?disabled=${this.status==="loading"}
      >
        ${this.status==="loading"?"…":this.buttonLabel}
      </button>
      ${this.error?a`<p class="error" part="error" id="error" role="alert">
              ${this.error}
            </p>`:l}
    </form>`}}h("hc-email-signup",qe);var ar=Symbol.for(""),Qr=(e)=>{if(e?.r!==ar)return;return e?._$litStatic$};var ei=(e)=>{if(e._$litStatic$!==void 0)return e._$litStatic$;else throw Error(`Value passed to 'literal' function must be a 'literal' result: ${e}. Use 'unsafeStatic' to pass non-literal values, but
            take care to ensure page security.`)},Y=(e,...t)=>({["_$litStatic$"]:t.reduce((r,i,o)=>r+ei(i)+e[o+1],e[0]),r:ar}),sr=new Map,Ze=(e)=>(t,...r)=>{let i=r.length,o,s,n=[],u=[],b=0,P=!1,g;while(b<i){g=t[b];while(b<i&&(s=r[b],o=Qr(s))!==void 0)g+=o+t[++b],P=!0;if(b!==i)u.push(s);n.push(g),b++}if(b===i)n.push(t[i]);if(P){let x=n.join("$$lit$$");if(t=sr.get(x),t===void 0)n.raw=n,sr.set(x,t=n);r=u}return e(t,...r)},nr=Ze(a),Ro=Ze(N),Lo=Ze(Wt);var lr=[Y`h1`,Y`h2`,Y`h3`,Y`h4`,Y`h5`,Y`h6`],ti=["title","heading","xl","lg","body","body"];class Ge extends c{static properties={level:{type:Number,reflect:!0},size:{reflect:!0}};constructor(){super();this.level=2}static styles=[m,d`
      :host {
        display: block;
        margin: 0 0 var(--hc-space-4);
      }
      .heading {
        margin: 0;
        font-family: var(--hc-font-display);
        font-weight: 400;
        line-height: var(--hc-leading-heading);
        text-wrap: balance;
      }
      .display {
        font-size: var(--hc-text-display);
        line-height: var(--hc-leading-display);
        letter-spacing: var(--hc-tracking-display);
      }
      .title {
        font-size: var(--hc-text-title);
      }
      .heading-size {
        font-size: var(--hc-text-heading);
      }
      .xl {
        font-size: var(--hc-text-xl);
      }
      .lg {
        font-size: var(--hc-text-lg);
      }
      .body {
        font-size: var(--hc-text-body);
      }
    `];render(){let e=Math.min(6,Math.max(1,Math.round(this.level||2))),t=this.size??ti[e-1],r=t==="heading"?"heading-size":t;return nr`<${lr[e-1]} class="heading ${r}" part="heading"><slot></slot></${lr[e-1]}>`}}class Ke extends c{static properties={color:{reflect:!0}};constructor(){super();this.color="red"}static styles=[m,d`
      :host {
        display: block;
        margin: 0 0 var(--hc-space-3);
        color: var(--hc-red-text);
        font-family: var(--hc-font-sans);
        font-size: var(--hc-text-xs);
        font-weight: 700;
        letter-spacing: var(--hc-tracking-kicker);
        line-height: var(--hc-leading-snug);
        text-transform: uppercase;
      }
      :host([color='muted']) {
        color: var(--hc-muted);
      }
      :host([color='inherit']) {
        color: inherit;
      }
    `];render(){return a`<slot></slot>`}}class Xe extends c{static properties={variant:{reflect:!0},still:{type:Boolean,reflect:!0}};constructor(){super();this.variant="brand",this.still=!1}static styles=d`
    :host {
      display: inline;
      background-image: var(--hc-gradient-brand);
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
      color: transparent;
      -webkit-box-decoration-break: clone;
      box-decoration-break: clone;
    }
    :host([variant='deep']) {
      background-image: var(--hc-gradient-brand-deep);
    }
    :host([variant='rainbow']) {
      background-image: var(--hc-gradient-rainbow);
      background-size: 200% 100%;
      animation: hc-rainbow 6s linear infinite;
    }
    :host([still]) {
      animation: none;
    }
    @keyframes hc-rainbow {
      from {
        background-position: 0% 50%;
      }
      to {
        background-position: -200% 50%;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none !important;
      }
    }
  `;render(){return a`<slot></slot>`}}h("hc-heading",Ge);h("hc-kicker",Ke);h("hc-gradient-text",Xe);class Je extends c{static properties={size:{reflect:!0}};constructor(){super();this.size="default"}static styles=[m,d`
      :host {
        display: block;
        width: min(var(--hc-max-width), 100% - 2 * var(--hc-gutter));
        margin-inline: auto;
      }
      :host([size='prose']) {
        width: min(var(--hc-prose-width), 100% - 2 * var(--hc-gutter));
      }
      :host([size='full']) {
        width: auto;
        padding-inline: var(--hc-gutter);
      }
    `];render(){return a`<slot></slot>`}}class Qe extends c{static properties={tone:{reflect:!0},bleed:{type:Boolean,reflect:!0},compact:{type:Boolean,reflect:!0}};constructor(){super();this.tone="default",this.bleed=!1,this.compact=!1}static styles=[m,d`
      :host {
        display: block;
        position: relative;
        padding-block: var(--hc-section-y);
        background: var(--hc-background);
        color: var(--hc-foreground);
      }
      :host([compact]) {
        padding-block: calc(var(--hc-section-y) / 2);
      }
      :host([tone='surface']) {
        background: var(--hc-surface);
      }
      :host([tone='ink']) {
        --hc-background: var(--hc-ink);
        --hc-foreground: var(--hc-cream);
        --hc-surface: #1f1f27;
        --hc-surface-hover: #2a2a33;
        --hc-border: rgba(255, 255, 255, 0.08);
        --hc-muted: rgba(255, 246, 235, 0.7);
        --hc-red-text: var(--hc-red-light);
        background: var(--hc-ink);
        color: var(--hc-cream);
      }
      :host([tone='wash']) {
        background: var(--hc-gradient-red-wash), var(--hc-background);
      }
      :host([tone='grid']) {
        background:
          linear-gradient(90deg, var(--hc-border) 1px, transparent 1px),
          linear-gradient(var(--hc-border) 1px, transparent 1px),
          var(--hc-background);
        background-size: 50px 50px;
      }
      .inner {
        width: min(var(--hc-max-width), 100% - 2 * var(--hc-gutter));
        margin-inline: auto;
      }
      :host([bleed]) .inner {
        width: auto;
      }
    `];render(){return a`<div class="inner" part="inner"><slot></slot></div>`}}class et extends c{static properties={size:{type:Number}};static styles=[m,d`
      :host {
        display: block;
        --hc-grid-size: 50px;
        --hc-grid-color: var(--hc-border);
        background-image:
          linear-gradient(90deg, var(--hc-grid-color) 1px, transparent 1px),
          linear-gradient(var(--hc-grid-color) 1px, transparent 1px);
        background-size: var(--hc-grid-size) var(--hc-grid-size);
      }
    `];updated(){if(this.size)this.style.setProperty("--hc-grid-size",`${this.size}px`);else this.style.removeProperty("--hc-grid-size")}render(){return a`<slot></slot>`}}class tt extends c{static properties={fill:{},flip:{type:Boolean,reflect:!0},line:{type:Boolean,reflect:!0}};constructor(){super();this.flip=!1,this.line=!1}static styles=[m,d`
      :host {
        display: block;
        line-height: 0;
        color: var(--hc-background);
        pointer-events: none;
      }
      :host([flip]) svg {
        transform: scaleY(-1);
      }
      svg {
        display: block;
        width: 100%;
        height: clamp(32px, 6vw, 80px);
      }
      .line {
        stroke: var(--hc-foreground);
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
        fill: none;
      }
    `];render(){return a`<svg
      part="svg"
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      style=${this.fill?`color: ${this.fill}`:""}
    >
      <path d="${"M0 56C180 56 260 12 440 12S700 60 920 60S1240 24 1440 36"}V80H0Z" fill="currentColor" />
      ${this.line?N`<path class="line" d=${"M0 56C180 56 260 12 440 12S700 60 920 60S1240 24 1440 36"} />`:l}
    </svg>`}}h("hc-container",Je);h("hc-section",Qe);h("hc-grid-paper",et);h("hc-wave",tt);var ri=1;class K extends j{constructor(e){super(e);if(this._value=l,e.type!==z.CHILD)throw Error(`${this.constructor.directiveName}() can only be used in child bindings`)}render(e){if(e===l||e==null)return this._templateResult=void 0,this._value=e;if(e===_)return e;if(typeof e!="string")throw Error(`${this.constructor.directiveName}() called with a non-string value`);if(e===this._value)return this._templateResult;this._value=e;let t=[e];return t.raw=t,this._templateResult={["_$litType$"]:this.constructor.resultType,strings:t,values:[]}}}K.directiveName="unsafeHTML";K.resultType=ri;var Jo=V(K);var ii=2;class ue extends K{}ue.directiveName="unsafeSVG";ue.resultType=ii;var cr=V(ue);var dr={email:'<path d="M25.709,21.048c0.241,-1.212 0.291,-2.792 0.291,-5.048c0,-2.256 -0.05,-3.836 -0.291,-5.048c-0.216,-1.11 -0.533,-1.577 -0.864,-1.853c-0.384,-0.32 -1.094,-0.641 -2.597,-0.844c-1.531,-0.209 -3.522,-0.255 -6.248,-0.255c-2.725,0 -4.717,0.046 -6.248,0.255c-1.503,0.203 -2.213,0.524 -2.597,0.844c-0.331,0.276 -0.648,0.743 -0.864,1.853c-0.241,1.212 -0.291,2.792 -0.291,5.048c0,2.256 0.05,3.836 0.291,5.048c0.216,1.11 0.533,1.577 0.864,1.853c0.384,0.32 1.094,0.641 2.597,0.843c1.531,0.21 3.523,0.256 6.248,0.256c2.726,0 4.717,-0.046 6.248,-0.256c1.503,-0.202 2.213,-0.523 2.597,-0.843c0.331,-0.276 0.648,-0.743 0.864,-1.853Zm-9.709,4.952c11,0 12,-0.833 12,-10c0,-9.167 -1,-10 -12,-10c-11,0 -12,0.833 -12,10c0,9.167 1,10 12,10Zm-8.651,-14.774c0.411,-0.344 1.023,-0.289 1.366,0.124c1.335,1.601 5.617,5.318 7.285,6.592c1.696,-1.296 5.931,-4.963 7.285,-6.592c0.343,-0.413 0.955,-0.468 1.366,-0.124c0.412,0.344 0.467,0.957 0.124,1.37c-0.695,0.838 -2.02,2.129 -3.429,3.404c1.409,1.275 2.734,2.566 3.429,3.404c0.343,0.412 0.288,1.026 -0.124,1.37c-0.411,0.344 -1.023,0.289 -1.366,-0.124c-0.662,-0.798 -2.015,-2.083 -3.422,-3.339c-1.102,0.95 -2.137,1.789 -2.841,2.291c-0.302,0.213 -0.644,0.398 -1.022,0.398c-0.378,0 -0.72,-0.185 -1.021,-0.398c-0.691,-0.492 -1.728,-1.335 -2.835,-2.292c-1.414,1.264 -2.775,2.556 -3.429,3.34c-0.343,0.413 -0.955,0.468 -1.366,0.124c-0.411,-0.344 -0.467,-0.957 -0.124,-1.37l0.001,-0.001c0.683,-0.822 2.018,-2.119 3.436,-3.403c-1.418,-1.284 -2.753,-2.582 -3.436,-3.403l-0.001,-0.001c-0.343,-0.413 -0.287,-1.026 0.124,-1.37Z"></path>',github:'<path d="M16 6C21.1 6 23.247 6.576 24.336 7.665C25.425 8.754 26 10.9 26 16C26 21.1 25.425 23.247 24.336 24.336C23.247 25.425 21.1 26 16 26C10.9 26 8.753 25.425 7.664 24.336C6.575 23.247 6 21.1 6 16C6 10.9 6.575 8.753 7.664 7.665C8.753 6.576 10.9 6 16 6ZM28 16C28 6 26 4 16 4C6 4 4 6 4 16C4 26 6 28 16 28C26 28 28 26 28 16Z"></path><path d="M13.313 23.948C13.318 24.831 13.328 27.397 13.328 27.647H18.742C18.742 27.532 18.743 27.122 18.745 26.573C18.749 25.464 18.755 23.791 18.755 22.845C18.755 21.858 18.406 21.212 18.014 20.885C20.447 20.624 23 19.729 23 15.664C23 14.509 22.577 13.565 21.877 12.825C21.99 12.557 22.365 11.481 21.769 10.025C21.769 10.025 20.854 9.74 18.769 11.109C17.896 10.874 16.962 10.757 16.035 10.753C15.106 10.757 14.172 10.874 13.301 11.109C11.215 9.74 10.298 10.025 10.298 10.025C9.704 11.481 10.078 12.557 10.191 12.825C9.493 13.565 9.067 14.509 9.067 15.664C9.067 19.719 11.616 20.627 14.041 20.894C13.729 21.158 13.447 21.625 13.348 22.308C12.726 22.579 11.144 23.046 10.17 21.429C10.17 21.429 9.593 20.413 8.497 20.338C8.497 20.338 7.431 20.325 8.422 20.981C8.422 20.981 9.138 21.307 9.635 22.529C9.635 22.529 10.276 24.587 13.313 23.948Z"></path>',idea:'<g><path d="M15,4c0,-0.552 0.448,-1 1,-1c0.552,0 1,0.448 1,1l0,2c0,0.552 -0.448,1 -1,1c-0.552,0 -1,-0.448 -1,-1l0,-2Zm-5.879,2.707c-0.39,-0.39 -1.023,-0.39 -1.414,0c-0.39,0.391 -0.39,1.024 0,1.414l1.414,1.415c0.391,0.39 1.024,0.39 1.415,0c0.39,-0.391 0.39,-1.024 0,-1.415l-1.415,-1.414Zm9.688,11.72c0.732,-0.786 1.191,-1.881 1.191,-3.251c0,-2.361 -1.845,-4.176 -4,-4.176c-2.155,0 -4,1.815 -4,4.176c0,1.537 0.335,2.397 1.168,3.224c0.86,0.854 1.674,2.086 1.812,3.6l2.046,0c0.158,-1.539 1.024,-2.757 1.783,-3.573Zm1.464,1.363c-0.703,0.754 -1.273,1.677 -1.273,2.708c0,0.829 -0.672,1.502 -1.502,1.502l-2.95,0c-0.855,0 -1.548,-0.693 -1.548,-1.548c0,-1.009 -0.525,-1.922 -1.241,-2.633c-1.295,-1.286 -1.759,-2.704 -1.759,-4.643c0,-3.411 2.686,-6.176 6,-6.176c3.314,0 6,2.765 6,6.176c0,1.841 -0.628,3.433 -1.727,4.614Zm-3.509,5.21c0.758,0 0.777,0.126 0.046,0.327l-3.45,0.949c-0.182,0.049 -0.36,-0.088 -0.36,-0.276c0,-0.218 0.07,-0.42 0.189,-0.585c0.089,-0.123 0.232,-0.19 0.378,-0.23l0.565,-0.151c0.084,-0.023 0.171,-0.034 0.258,-0.034l2.374,0Zm-3.762,2.534c0.027,0.386 0.474,0.514 0.847,0.414l4.603,-1.234c0.323,-0.086 0.548,-0.379 0.548,-0.714c0,-0.265 -0.287,-0.391 -0.543,-0.322l-5.143,1.378c-0.185,0.049 -0.314,0.217 -0.314,0.409c0,0.023 0.001,0.046 0.002,0.069Zm3.515,1.466c0.088,0 0.175,-0.012 0.259,-0.034l1.137,-0.305c0.105,-0.028 0.205,-0.073 0.296,-0.134l0.346,-0.23c0.278,-0.186 0.445,-0.498 0.445,-0.832c0,-0.066 -0.062,-0.114 -0.126,-0.097l-4.587,1.23c-0.109,0.029 -0.132,0.172 -0.039,0.234c0.164,0.11 0.357,0.168 0.555,0.168l1.714,0Zm8.018,-22.293c-0.39,-0.39 -1.023,-0.39 -1.414,0l-1.414,1.414c-0.39,0.391 -0.39,1.024 0,1.415c0.391,0.39 1.024,0.39 1.414,0l1.415,-1.415c0.39,-0.39 0.39,-1.023 0,-1.414Zm2.464,7.293c0.552,0 1,0.448 1,1c0,0.552 -0.448,1 -1,1l-2,0c-0.552,0 -1,-0.448 -1,-1c0,-0.552 0.448,-1 1,-1l2,0Zm-19,1c0,-0.552 -0.448,-1 -1,-1l-2,0c-0.552,0 -1,0.448 -1,1c0,0.552 0.448,1 1,1l2,0c0.552,0 1,-0.448 1,-1Z"></path></g>',important:'<path d="M26 16c0 5.523-4.477 10-10 10S6 21.523 6 16 10.477 6 16 6s10 4.477 10 10zm2 0c0 6.627-5.373 12-12 12S4 22.627 4 16 9.373 4 16 4s12 5.373 12 12z"></path><path d="M16 23a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16 19c1.5 0 2-5 2-7.5C18 10 17.5 9 16 9s-2 1-2 2.5c0 2.5.5 7.5 2 7.5z"></path>',info:'<path d="M26 16c0 5.523-4.477 10-10 10S6 21.523 6 16 10.477 6 16 6s10 4.477 10 10zm2 0c0 6.627-5.373 12-12 12S4 22.627 4 16 9.373 4 16 4s12 5.373 12 12z"></path><path d="M16 12.75a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16 22.25c-.552 0-1-.392-1-.875v-6.25c0-.483.448-.875 1-.875s1 .392 1 .875v6.25c0 .483-.448.875-1 .875z"></path>',instagram:'<path d="M16 6c5.1 0 7.247.575 8.336 1.664C25.425 8.753 26 10.9 26 16s-.575 7.247-1.664 8.336C23.247 25.425 21.1 26 16 26s-7.247-.575-8.336-1.664C6.575 23.247 6 21.1 6 16s.575-7.247 1.664-8.336C8.753 6.575 10.9 6 16 6zm0-2c10 0 12 2 12 12s-2 12-12 12S4 26 4 16 6 4 16 4z"></path><path d="M16 9.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 1 0 0-12.324zM16 20a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm7.845-10.405a1.44 1.44 0 1 1-2.88 0 1.44 1.44 0 0 1 2.88 0z"></path>',youtube:'<path d="M20.0065 15.7665L13.5265 19.1265L13.522 12.384L20.0065 15.7665Z"></path><path d="M15.7501 6C20.8501 6 22.9971 6.576 24.0861 7.665C25.1751 8.754 25.7501 10.9 25.7501 16C25.7501 21.1 25.1751 23.247 24.0861 24.336C22.9971 25.425 20.8501 26 15.7501 26C10.6501 26 8.50306 25.425 7.41406 24.336C6.32506 23.247 5.75006 21.1 5.75006 16C5.75006 10.9 6.32506 8.753 7.41406 7.665C8.50306 6.576 10.6501 6 15.7501 6ZM27.7501 16C27.7501 6 25.7501 4 15.7501 4C5.75006 4 3.75006 6 3.75006 16C3.75006 26 5.75006 28 15.7501 28C25.7501 28 27.7501 26 27.7501 16Z"></path>'};var hr=new Map(Object.entries(dr)),rt=new Set,oi=(e)=>{for(let[t,r]of Object.entries(e))hr.set(t,r);for(let t of rt)t.requestUpdate()};class fe extends c{static cdn="https://icons.hackclub.com/api/icons/black/";static properties={glyph:{reflect:!0},size:{type:Number},label:{}};constructor(){super();this.glyph="like",this.size=32}static styles=d`
    :host {
      display: inline-flex;
      flex-shrink: 0;
      line-height: 0;
      vertical-align: middle;
    }
    svg {
      display: block;
      fill: currentColor;
    }
    .mask {
      display: block;
      background-color: currentColor;
      -webkit-mask: var(--src) center / contain no-repeat;
      mask: var(--src) center / contain no-repeat;
    }
  `;connectedCallback(){super.connectedCallback(),rt.add(this)}disconnectedCallback(){super.disconnectedCallback(),rt.delete(this)}render(){let e=this.size||32,t={role:this.label?"img":void 0,hidden:this.label?void 0:"true",label:this.label||void 0},r=hr.get(this.glyph);if(r===void 0){let i=`${fe.cdn}${encodeURIComponent(this.glyph)}.svg`;return a`<span
        class="mask"
        part="svg"
        style="width:${e}px;height:${e}px;--src:url(${JSON.stringify(i)})"
        role=${p(t.role)}
        aria-hidden=${p(t.hidden)}
        aria-label=${p(t.label)}
      ></span>`}return a`<svg
      part="svg"
      viewBox="0 0 32 32"
      width=${e}
      height=${e}
      role=${p(t.role)}
      aria-hidden=${p(t.hidden)}
      aria-label=${p(t.label)}
      fill-rule="evenodd"
      clip-rule="evenodd"
      stroke-linejoin="round"
      stroke-miterlimit="1.414"
    >
      ${cr(r)}
    </svg>`}}h("hc-icon",fe);var ps="hc-site-theme",it="hc-theme-change",si=()=>typeof document<"u",ur=()=>typeof matchMedia==="function"?matchMedia("(prefers-color-scheme: dark)"):void 0,ot=()=>{try{let e=localStorage.getItem("hc-site-theme");if(e==="light"||e==="dark")return e}catch{}return"system"},ai=(e)=>e==="system"?ur()?.matches?"dark":"light":e,fr=(e)=>{let t=ai(e);if(!si())return t;let r=document.documentElement;return r.classList.toggle("dark",t==="dark"),r.dataset.theme=t,r.style.colorScheme=t,document.dispatchEvent(new CustomEvent("hc-theme-change",{detail:{preference:e,theme:t}})),t},mr=(e)=>{try{if(e==="system")localStorage.removeItem("hc-site-theme");else localStorage.setItem("hc-site-theme",e)}catch{}return fr(e)},pr=!1,gr=()=>{if(pr)return;let e=ur();if(!e)return;pr=!0,e.addEventListener("change",()=>{if(ot()==="system")fr("system")})},us="(function(){try{var s=localStorage.getItem('hc-site-theme'),t=s==='dark'||s==='light'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),r=document.documentElement;r.classList.toggle('dark',t==='dark');r.dataset.theme=t;r.style.colorScheme=t}catch(e){}})();";var X=["light","system","dark"],me={light:"Light",dark:"Dark",system:"System"},ni={light:N`<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>`,dark:N`<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>`,system:N`<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/>`};class st extends c{static properties={variant:{reflect:!0},preference:{state:!0}};constructor(){super();this.#e=(e)=>{this.preference=e.detail.preference},this.variant="icon",this.preference="system"}static styles=[m,d`
      :host {
        display: inline-flex;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 1px solid var(--hc-border);
        border-radius: var(--hc-radius-pill);
        background: var(--hc-surface);
        color: inherit;
        font: inherit;
        cursor: pointer;
        transition: background-color var(--hc-duration-base)
          var(--hc-ease-standard);
      }
      button:hover {
        background: var(--hc-surface-hover);
      }
      button:focus-visible {
        ${y}
      }
      :host([variant='labeled']) button {
        width: auto;
        height: auto;
        padding: 4px 0;
        border: 0;
        background: none;
        font-family: var(--hc-font-sans);
        font-size: var(--hc-text-sm);
        opacity: 0.8;
      }
      :host([variant='labeled']) button:hover {
        opacity: 1;
      }
      svg {
        width: 20px;
        height: 20px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    `];#e;connectedCallback(){super.connectedCallback(),this.preference=ot(),gr(),document.addEventListener(it,this.#e),requestAnimationFrame(()=>document.documentElement.classList.add("hc-theme-ready"))}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener(it,this.#e)}#t(){let e=X[(X.indexOf(this.preference)+1)%X.length];mr(e)}render(){let e=X[(X.indexOf(this.preference)+1)%X.length];return a`<button
      part="button"
      type="button"
      aria-label="Theme: ${me[this.preference]}. Switch to ${me[e]}."
      title="Theme: ${me[this.preference]}"
      @click=${this.#t}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        ${ni[this.preference]}
      </svg>
      ${this.variant==="labeled"?a`<span>${me[this.preference]} theme</span>`:null}
    </button>`}}h("hc-theme-toggle",st);class at extends c{static properties={src:{},alt:{},caption:{},rotate:{type:Number}};constructor(){super();this.src="",this.alt="",this.rotate=-4}static styles=[m,d`
      :host {
        display: inline-block;
        --hc-polaroid-width: 240px;
      }
      figure {
        width: var(--hc-polaroid-width);
        margin: 0;
        border: 4px solid var(--hc-paper);
        border-radius: var(--hc-radius-photo);
        background: var(--hc-paper);
        box-shadow: var(--hc-shadow-photo);
        transform: rotate(var(--r));
        transition:
          transform var(--hc-duration-medium) var(--hc-ease-playful),
          box-shadow var(--hc-duration-medium) var(--hc-ease-playful);
      }
      figure:hover {
        transform: rotate(0deg) translateY(-6px) scale(1.03);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
      }
      img {
        display: block;
        width: 100%;
        height: auto;
        border-radius: calc(var(--hc-radius-photo) - 4px);
      }
      figcaption {
        padding: 10px 6px 6px;
        color: var(--hc-ink);
        font-family: var(--hc-font-sans);
        font-size: var(--hc-text-sm);
        text-align: center;
      }
      @media (prefers-reduced-motion: reduce) {
        figure {
          transition: none;
        }
        figure:hover {
          transform: rotate(var(--r));
        }
      }
    `];render(){let e=this.caption||this.querySelector('[slot="caption"]');return a`<figure part="frame" style="--r: ${this.rotate||0}deg">
      <img part="image" src=${this.src} alt=${this.alt} loading="lazy" />
      ${e?a`<figcaption>
              <slot name="caption">${this.caption}</slot>
            </figcaption>`:l}
    </figure>`}}class nt extends c{static properties={src:{},alt:{},rotate:{type:Number},movable:{type:Boolean,reflect:!0},dragging:{type:Boolean,reflect:!0}};#e;#t;#r;constructor(){super();this.#e=0,this.#t=0,this.#r=null,this.src="",this.alt="",this.rotate=6,this.movable=!1,this.dragging=!1}static styles=[m,d`
      :host {
        display: inline-block;
        --hc-sticker-width: 120px;
        touch-action: auto;
      }
      :host([movable]) {
        cursor: grab;
        touch-action: none;
      }
      :host([dragging]) {
        cursor: grabbing;
        z-index: 10;
      }
      .sticker {
        display: block;
        transform: translate(var(--x, 0), var(--y, 0)) rotate(var(--r));
        transition: transform var(--hc-duration-medium) var(--hc-ease-playful);
      }
      :host([dragging]) .sticker {
        transition: none;
      }
      :host([movable]) .sticker:focus-visible {
        ${y}
        border-radius: var(--hc-radius-md);
      }
      img {
        display: block;
        width: var(--hc-sticker-width);
        height: auto;
        filter: drop-shadow(var(--hc-shadow-sticker));
        transition:
          transform var(--hc-duration-medium) var(--hc-ease-playful),
          filter var(--hc-duration-medium) var(--hc-ease-playful);
        user-select: none;
        -webkit-user-drag: none;
      }
      .sticker:hover img,
      :host([dragging]) img {
        transform: scale(1.06);
        filter: drop-shadow(var(--hc-shadow-sticker-hover));
      }
      @media (prefers-reduced-motion: reduce) {
        .sticker,
        img {
          transition: none;
        }
      }
    `];#i(){let e=this.renderRoot.querySelector(".sticker");e?.style.setProperty("--x",`${this.#e}px`),e?.style.setProperty("--y",`${this.#t}px`)}#o(e){if(!this.movable||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId),this.#r={x:this.#e,y:this.#t,px:e.clientX,py:e.clientY},this.dragging=!0,e.preventDefault()}#a(e){if(!this.#r)return;this.#e=this.#r.x+e.clientX-this.#r.px,this.#t=this.#r.y+e.clientY-this.#r.py,this.#i()}#s(){if(!this.#r)return;this.#r=null,this.dragging=!1,this.dispatchEvent(new CustomEvent("hc-move",{detail:{x:this.#e,y:this.#t},bubbles:!0}))}#n(e){if(!this.movable)return;let t=e.shiftKey?40:10,i={ArrowLeft:[-t,0],ArrowRight:[t,0],ArrowUp:[0,-t],ArrowDown:[0,t]}[e.key];if(!i)return;e.preventDefault(),this.#e+=i[0],this.#t+=i[1],this.#i()}render(){return a`<span
      class="sticker"
      style="--r: ${this.rotate||0}deg"
      tabindex=${p(this.movable?"0":void 0)}
      role=${p(this.movable?"group":void 0)}
      aria-roledescription=${p(this.movable?"movable sticker":void 0)}
      aria-label=${p(this.movable?`${this.alt||"Sticker"}. Use arrow keys to move.`:void 0)}
      @pointerdown=${this.#o}
      @pointermove=${this.#a}
      @pointerup=${this.#s}
      @pointercancel=${this.#s}
      @keydown=${this.#n}
    >
      <img part="image" src=${this.src} alt=${this.alt} draggable="false" />
    </span>`}}h("hc-polaroid",at);h("hc-sticker",nt);var li="(max-width: 1023.98px)",ci="https://assets.hackclub.com/flag-orpheus-top.svg",br=0;class lt extends c{static properties={logoSrc:{attribute:"logo-src"},logoAlt:{attribute:"logo-alt"},logoHref:{attribute:"logo-href"},label:{},sticky:{type:Boolean,reflect:!0},invert:{type:Boolean,reflect:!0},open:{type:Boolean,reflect:!0},mobile:{type:Boolean,reflect:!0},scrolled:{type:Boolean,reflect:!0}};#e;#t;constructor(){super();this.#e=`hc-nav-menu-${br++}`,this.#r=()=>{let e=window.scrollY>8;if(e!==this.scrolled)this.scrolled=e},this.#i=()=>{if(this.mobile=!!this.#t?.matches,!this.mobile)this.open=!1;for(let e of this.querySelectorAll("hc-nav-menu"))e.stacked=this.mobile},this.#o=(e)=>{if(e.key==="Escape"&&this.open)this.open=!1,this.renderRoot.querySelector(".toggle")?.focus()},this.logoSrc=ci,this.logoAlt="Hack Club",this.logoHref="/",this.label="Main",this.sticky=!1,this.invert=!1,this.open=!1,this.mobile=!1,this.scrolled=!1}static styles=[m,d`
      :host {
        display: block;
        position: relative;
        z-index: 100;
        color: var(--hc-foreground);
        font-family: var(--hc-font-sans);
      }
      :host([sticky]) {
        position: sticky;
        top: 0;
      }
      :host([invert]:not([scrolled]):not([open])) {
        color: var(--hc-cream);
      }

      .bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--hc-space-6);
        height: var(--hc-nav-height);
        padding: 0 clamp(16px, 4vw, 55px) 0 clamp(16px, 3vw, 32px);
        border-bottom: 1px solid transparent;
        transition:
          background-color var(--hc-duration-base) var(--hc-ease-out),
          border-color var(--hc-duration-base) var(--hc-ease-out);
      }
      :host([sticky][scrolled]) .bar {
        background: var(--hc-nav-bg);
        border-bottom-color: var(--hc-border);
        -webkit-backdrop-filter: blur(16px);
        backdrop-filter: blur(16px);
      }
      /* backdrop-filter would become the containing block of the fixed mobile menu */
      :host([open]) .bar {
        background: var(--hc-background);
        border-bottom-color: var(--hc-border);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }

      .logo {
        display: flex;
        align-items: center;
        flex-shrink: 0;
        border-radius: var(--hc-radius-md);
        color: inherit;
        text-decoration: none;
      }
      .logo:focus-visible {
        ${y}
      }
      .logo img,
      ::slotted([slot='logo']) {
        display: block;
        height: 48px;
        width: auto;
      }

      .menu {
        display: flex;
        align-items: center;
        gap: var(--hc-space-6);
      }
      ::slotted(a) {
        color: inherit;
        font-size: var(--hc-text-body);
        text-decoration: none;
        transition: opacity var(--hc-duration-fast) var(--hc-ease-standard);
      }
      ::slotted(a:hover) {
        opacity: 0.6;
      }
      ::slotted(a[aria-current='page']) {
        font-weight: 700;
      }

      .toggle {
        display: none;
        flex-direction: column;
        justify-content: center;
        gap: 5px;
        width: 44px;
        height: 44px;
        padding: 9px;
        border: 0;
        border-radius: var(--hc-radius-md);
        background: none;
        color: inherit;
        cursor: pointer;
      }
      .toggle:focus-visible {
        ${y}
      }
      .toggle span {
        display: block;
        width: 26px;
        height: 3px;
        border-radius: 2px;
        background: currentColor;
        transition:
          transform var(--hc-duration-medium) var(--hc-ease-out),
          opacity var(--hc-duration-base) var(--hc-ease-out);
      }
      :host([open]) .toggle span:nth-child(1) {
        transform: translateY(8px) rotate(45deg);
      }
      :host([open]) .toggle span:nth-child(2) {
        opacity: 0;
      }
      :host([open]) .toggle span:nth-child(3) {
        transform: translateY(-8px) rotate(-45deg);
      }

      /* Mobile: the menu becomes a full-screen sheet */
      :host([mobile]) .toggle {
        display: flex;
      }
      :host([mobile]) .menu {
        position: fixed;
        inset: var(--hc-nav-height) 0 0;
        flex-direction: column;
        align-items: stretch;
        gap: var(--hc-space-2);
        padding: var(--hc-space-6) var(--hc-space-6) var(--hc-space-12);
        overflow-y: auto;
        background: var(--hc-nav-bg);
        -webkit-backdrop-filter: blur(14px);
        backdrop-filter: blur(14px);
        color: var(--hc-foreground);
        visibility: hidden;
        opacity: 0;
        transform: translateY(-8px);
        transition:
          opacity var(--hc-duration-base) var(--hc-ease-out),
          transform var(--hc-duration-base) var(--hc-ease-out),
          visibility 0s linear var(--hc-duration-base);
      }
      :host([mobile][open]) .menu {
        visibility: visible;
        opacity: 1;
        transform: none;
        transition:
          opacity var(--hc-duration-base) var(--hc-ease-out),
          transform var(--hc-duration-base) var(--hc-ease-out);
      }
      :host([mobile]) ::slotted(a) {
        padding: var(--hc-space-3) 0;
        font-size: var(--hc-text-lg);
      }
      :host([mobile]) ::slotted([slot='cta']) {
        margin-top: var(--hc-space-4);
      }
      :host([mobile]) ::slotted([slot='end']) {
        align-self: center;
        margin-top: var(--hc-space-4);
      }

      @media (prefers-reduced-motion: reduce) {
        .bar,
        .menu,
        .toggle span {
          transition: none !important;
        }
      }
    `];#r;#i;#o;connectedCallback(){super.connectedCallback(),window.addEventListener("scroll",this.#r,{passive:!0}),document.addEventListener("keydown",this.#o),this.#t=matchMedia(li),this.#t.addEventListener("change",this.#i),this.#i(),this.#r()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("scroll",this.#r),document.removeEventListener("keydown",this.#o),this.#t?.removeEventListener("change",this.#i),document.documentElement.style.removeProperty("overflow")}updated(e){if(e.has("open")){if(this.open&&this.mobile)document.documentElement.style.overflow="hidden";else document.documentElement.style.removeProperty("overflow");this.dispatchEvent(new Event("hc-toggle",{bubbles:!0}))}}#a(e){if(e.composedPath().find((r)=>r instanceof HTMLAnchorElement)&&this.mobile)this.open=!1}#s(){this.#i()}render(){return a`<div class="bar" part="bar">
      <a class="logo" part="logo" href=${this.logoHref}>
        <slot name="logo"><img src=${this.logoSrc} alt=${this.logoAlt} /></slot>
      </a>
      <button
        class="toggle"
        part="toggle"
        type="button"
        aria-label=${this.open?"Close menu":"Open menu"}
        aria-expanded=${this.open?"true":"false"}
        aria-controls=${this.#e}
        @click=${()=>this.open=!this.open}
      >
        <span></span><span></span><span></span>
      </button>
      <nav
        class="menu"
        part="menu"
        id=${this.#e}
        aria-label=${this.label}
        ?inert=${this.mobile&&!this.open}
        @click=${this.#a}
      >
        <slot @slotchange=${this.#s}></slot>
        <slot name="cta"></slot>
        <slot name="end"></slot>
      </nav>
    </div>`}}class ct extends c{static properties={label:{},open:{type:Boolean,reflect:!0},stacked:{type:Boolean,reflect:!0},align:{reflect:!0}};#e;#t;constructor(){super();this.#e=`hc-nav-dropdown-${br++}`,this.#r=(e)=>{if(this.open&&!e.composedPath().includes(this))this.open=!1},this.#i=(e)=>{if(e.key==="Escape"&&this.open)e.stopPropagation(),this.open=!1,this.renderRoot.querySelector(".trigger")?.focus()},this.label="Menu",this.open=!1,this.stacked=!1,this.align="start"}static styles=[m,d`
      :host {
        display: block;
        position: relative;
      }
      .trigger {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        font-size: var(--hc-text-body);
        cursor: pointer;
        transition: opacity var(--hc-duration-fast) var(--hc-ease-standard);
      }
      .trigger:hover {
        opacity: 0.6;
      }
      .trigger:focus-visible {
        ${y}
        border-radius: var(--hc-radius-sm);
      }
      .trigger svg {
        transition: transform var(--hc-duration-base) var(--hc-ease-out);
      }
      :host([open]) .trigger svg {
        transform: rotate(180deg);
      }

      .panel {
        position: absolute;
        top: calc(100% + 12px);
        left: -16px;
        display: none;
        flex-direction: column;
        gap: 2px;
        min-width: 220px;
        padding: 8px;
        border-radius: var(--hc-radius-lg);
        background: var(--hc-surface);
        box-shadow: var(--hc-shadow-popover);
        color: var(--hc-foreground);
        animation: dd-in var(--hc-duration-base) var(--hc-ease-out);
      }
      /* Bridge the gap so the pointer can travel from trigger to panel */
      .panel::before {
        content: '';
        position: absolute;
        bottom: 100%;
        left: 0;
        right: 0;
        height: 12px;
      }
      :host([align='end']) .panel {
        left: auto;
        right: -16px;
      }
      :host([open]) .panel {
        display: flex;
      }
      @keyframes dd-in {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
      }

      ::slotted(a) {
        display: block;
        padding: 10px 20px;
        border-radius: var(--hc-radius-md);
        color: inherit;
        font-size: var(--hc-text-md);
        text-decoration: none;
        white-space: nowrap;
        transition:
          padding var(--hc-duration-base) var(--hc-ease-out),
          color var(--hc-duration-base) var(--hc-ease-out),
          background-color var(--hc-duration-base) var(--hc-ease-out),
          box-shadow var(--hc-duration-base) var(--hc-ease-out);
      }
      ::slotted(a:hover),
      ::slotted(a:focus-visible) {
        padding-left: 26px;
        background: var(--hc-background);
        color: var(--hc-red-text);
        box-shadow: 0 4px 12px rgba(236, 55, 80, 0.12);
        outline: none;
      }

      /* Mobile: an inline disclosure */
      :host([stacked]) .trigger {
        width: 100%;
        justify-content: space-between;
        padding: var(--hc-space-3) 0;
        font-size: var(--hc-text-lg);
      }
      :host([stacked]) .panel {
        position: static;
        min-width: 0;
        padding: 0 0 var(--hc-space-2) var(--hc-space-3);
        background: none;
        box-shadow: none;
      }
      :host([stacked]) .panel::before {
        display: none;
      }

      @media (prefers-reduced-motion: reduce) {
        .panel {
          animation: none;
        }
        .trigger svg,
        ::slotted(a) {
          transition: none;
        }
      }
    `];#r;#i;connectedCallback(){super.connectedCallback(),document.addEventListener("click",this.#r),this.addEventListener("keydown",this.#i)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("click",this.#r),this.removeEventListener("keydown",this.#i),clearTimeout(this.#t)}#o(e){if(this.stacked||e.pointerType!=="mouse")return;clearTimeout(this.#t),this.open=!0}#a(e){if(this.stacked||e.pointerType!=="mouse")return;this.#t=setTimeout(()=>this.open=!1,150)}#s(e){if(this.stacked)return;let t=e.relatedTarget;if(!t||!this.contains(t))this.open=!1}render(){return a`<div
      @pointerenter=${this.#o}
      @pointerleave=${this.#a}
      @focusout=${this.#s}
    >
      <button
        class="trigger"
        part="trigger"
        type="button"
        aria-expanded=${this.open?"true":"false"}
        aria-controls=${this.#e}
        @click=${()=>this.open=!this.open}
      >
        ${this.label} ${Kt}
      </button>
      <div class="panel" part="panel" id=${this.#e}>
        <slot></slot>
      </div>
    </div>`}}h("hc-nav",lt);h("hc-nav-menu",ct);var di="https://assets.hackclub.com/flag-standalone-bw.svg",hi=[{label:"GitHub",href:"https://github.com/hackclub",glyph:"github"},{label:"YouTube",href:"https://www.youtube.com/c/HackClubHQ",glyph:"youtube"},{label:"Instagram",href:"https://www.instagram.com/starthackclub",glyph:"instagram"},{label:"Email",href:"mailto:team@hackclub.com",glyph:"email"}];class dt extends c{static properties={logoHref:{attribute:"logo-href"}};constructor(){super();this.logoHref="/"}static styles=[m,d`
      :host {
        display: block;
        position: relative;
        /* The footer is always dark */
        --hc-foreground: var(--hc-paper);
        --hc-surface: rgba(255, 255, 255, 0.06);
        --hc-surface-hover: rgba(255, 255, 255, 0.12);
        --hc-border: rgba(255, 255, 255, 0.14);
        --hc-muted: rgba(255, 255, 255, 0.8);
        --hc-red-text: var(--hc-red-light);
        --hc-footer-grid: rgba(255, 255, 255, 0.1);
        color-scheme: dark;
        color: var(--hc-paper);
        font-family: var(--hc-font-sans);
      }
      footer {
        position: relative;
        padding: 80px clamp(24px, 6vw, 80px) 60px;
        background:
          linear-gradient(90deg, var(--hc-footer-grid) 1px, transparent 1px),
          linear-gradient(var(--hc-footer-grid) 1px, transparent 1px),
          var(--hc-black);
        background-size: 50px 50px;
      }
      .art {
        position: absolute;
        top: 0;
        right: 0;
        width: clamp(240px, 40vw, 600px);
        transform: translateY(-40%);
        pointer-events: none;
      }
      ::slotted([slot='art']) {
        display: block;
        width: 100%;
        height: auto;
      }
      .top,
      .bottom {
        max-width: var(--hc-max-width);
        margin: 0 auto;
        display: flex;
        flex-wrap: wrap;
      }
      .top {
        gap: 48px 64px;
        margin-bottom: 64px;
      }
      .brand {
        flex: 0 0 280px;
        max-width: 100%;
      }
      .logo {
        display: inline-block;
        margin-bottom: 28px;
        border-radius: var(--hc-radius-md);
        color: inherit;
        text-decoration: none;
      }
      .logo:focus-visible {
        ${y}
      }
      .logo img {
        display: block;
        width: 200px;
        height: auto;
        filter: invert(1);
      }
      ::slotted([slot='logo']) {
        display: block;
        max-width: 200px;
      }
      .about {
        margin-bottom: 32px;
        font-size: var(--hc-text-body);
        line-height: var(--hc-leading-snug);
      }
      .about p {
        margin: 0;
      }
      .social {
        display: flex;
        gap: 12px;
      }
      .social a,
      ::slotted([slot='social']) {
        color: inherit;
      }
      .social a {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 56px;
        height: 56px;
        border-radius: var(--hc-radius-md);
        opacity: 0.85;
        transition: opacity var(--hc-duration-fast) var(--hc-ease-standard);
      }
      .social a:hover {
        opacity: 1;
      }
      .social a:focus-visible {
        ${y}
      }
      .columns {
        display: flex;
        flex-wrap: wrap;
        gap: 48px;
      }
      .bottom {
        align-items: flex-start;
        justify-content: space-between;
        gap: 24px;
        padding-top: 32px;
        font-size: var(--hc-text-sm);
        line-height: var(--hc-leading-normal);
      }
      .legal {
        max-width: 720px;
        opacity: 0.8;
      }
      .legal p {
        margin: 0;
      }
      .legal a,
      ::slotted([slot='legal']) {
        color: inherit;
      }

      @media (max-width: 767px) {
        footer {
          padding-top: 120px;
        }
      }
    `];render(){let e=new Date().getFullYear();return a`<footer part="footer">
      <div class="art"><slot name="art"></slot></div>
      <div class="top">
        <div class="brand">
          <a class="logo" href=${this.logoHref}>
            <slot name="logo"><img src=${di} alt="Hack Club" /></slot>
          </a>
          <div class="about">
            <slot name="about"><p>For teens, by teens.</p></slot>
          </div>
          <div class="social">
            <slot name="social">
              ${hi.map((t)=>a`<a
                    href=${t.href}
                    aria-label=${t.label}
                    target=${p(t.href.startsWith("http")?"_blank":void 0)}
                    rel=${p(t.href.startsWith("http")?"noopener noreferrer":void 0)}
                    ><hc-icon glyph=${t.glyph} size="48"></hc-icon
                  ></a>`)}
            </slot>
          </div>
        </div>
        <div class="columns"><slot></slot></div>
      </div>
      <div class="bottom">
        <div class="legal">
          <slot name="legal">
            <p>
              © ${e} Hack Club. Registered under
              <a href="https://the.hackfoundation.org/">The Hack Foundation</a>,
              a 501(c)(3) nonprofit (EIN: 81-2908499).
            </p>
          </slot>
        </div>
        <slot name="end"
          ><hc-theme-toggle variant="labeled"></hc-theme-toggle
        ></slot>
      </div>
    </footer>`}}class ht extends c{static properties={heading:{}};constructor(){super();this.heading=""}static styles=[m,d`
      :host {
        display: block;
        min-width: 140px;
      }
      h2 {
        margin: 0 0 16px;
        font-family: var(--hc-font-sans);
        font-size: var(--hc-text-body);
        font-weight: 700;
        line-height: var(--hc-leading-snug);
      }
      .links {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 14px;
      }
      ::slotted(a) {
        color: inherit;
        font-size: var(--hc-text-sm);
        text-decoration: none;
        opacity: 0.8;
        transition: opacity var(--hc-duration-fast) var(--hc-ease-standard);
      }
      ::slotted(a:hover),
      ::slotted(a:focus-visible) {
        opacity: 1;
      }
    `];render(){return a`<h2>${this.heading}</h2>
      <div class="links"><slot></slot></div>`}}h("hc-footer",dt);h("hc-footer-column",ht);var pt=`/* Long-form content styling, matching hackclub.com's Markdown pages */

:where(hc-prose, .hc-prose) {
  display: block;
  max-width: var(--hc-prose-width);
  font-size: var(--hc-text-md);
  line-height: var(--hc-leading-prose);
  color: var(--hc-foreground);
}

:where(hc-prose, .hc-prose) > :first-child {
  margin-top: 0;
}

:where(hc-prose, .hc-prose) :where(h1, h2, h3, h4) {
  margin: 2em 0 0.6em;
  font-family: var(--hc-font-display);
  font-weight: 400;
  line-height: var(--hc-leading-heading);
}

:where(hc-prose, .hc-prose) :where(h1) {
  font-size: 2.5rem;
}
:where(hc-prose, .hc-prose) :where(h2) {
  font-size: 2rem;
}
:where(hc-prose, .hc-prose) :where(h3) {
  font-size: 1.5rem;
}
:where(hc-prose, .hc-prose) :where(h4) {
  font-size: 1.25rem;
  font-family: var(--hc-font-sans);
  font-weight: 700;
}

:where(hc-prose, .hc-prose) :where(p, ul, ol, blockquote, pre, table, figure) {
  margin: 0 0 1.25em;
}

:where(hc-prose, .hc-prose) :where(a) {
  color: var(--hc-red-text);
  text-decoration: underline;
  text-underline-offset: 2px;
}

:where(hc-prose, .hc-prose) :where(ul, ol) {
  padding-left: 1.5em;
}

:where(hc-prose, .hc-prose) :where(li) {
  margin-bottom: 0.4em;
}

:where(hc-prose, .hc-prose) li::marker {
  color: var(--hc-red);
}

:where(hc-prose, .hc-prose) :where(blockquote) {
  padding: 0.25em 0 0.25em 1.25em;
  border-left: 4px solid var(--hc-red);
  color: var(--hc-muted);
  font-style: italic;
}

:where(hc-prose, .hc-prose) :where(hr) {
  margin: 2.5em 0;
  border: 0;
  border-top: 2px solid var(--hc-border);
}

:where(hc-prose, .hc-prose) :where(img, video) {
  max-width: 100%;
  height: auto;
  border-radius: var(--hc-radius-card);
}

:where(hc-prose, .hc-prose) :where(code) {
  font-family: var(--hc-font-mono);
  font-size: 0.875em;
}

:where(hc-prose, .hc-prose) :where(:not(pre) > code) {
  padding: 0.125em 0.375em;
  border-radius: var(--hc-radius-sm);
  background: var(--hc-surface-hover);
}

:where(hc-prose, .hc-prose) :where(pre) {
  overflow-x: auto;
  padding: 1em 1.25em;
  border: 1px solid var(--hc-border);
  border-radius: var(--hc-radius-lg);
  background: var(--hc-surface);
  line-height: var(--hc-leading-normal);
}

:where(hc-prose, .hc-prose) :where(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95em;
}

:where(hc-prose, .hc-prose) :where(th, td) {
  padding: 0.6em 0.8em;
  border-bottom: 1px solid var(--hc-border);
  text-align: left;
}

:where(hc-prose, .hc-prose) :where(th) {
  font-weight: 700;
}

:where(hc-prose, .hc-prose) :where(figcaption) {
  margin-top: 0.5em;
  font-size: var(--hc-text-sm);
  color: var(--hc-muted);
  text-align: center;
}
`;var vr=new WeakSet,pi=(e)=>{if(vr.has(e))return;if(vr.add(e),"adoptedStyleSheets"in e&&typeof CSSStyleSheet==="function")try{let i=new CSSStyleSheet;i.replaceSync(pt),e.adoptedStyleSheets=[...e.adoptedStyleSheets,i];return}catch{}let t=document.createElement("style");t.dataset.hcProse="",t.textContent=pt,(e instanceof Document?e.head:e).prepend(t)};class ut extends c{createRenderRoot(){return this}connectedCallback(){super.connectedCallback(),pi(this.getRootNode())}render(){return l}}var ui={note:"info",tip:"idea",warning:"important",danger:"important"};class ft extends c{static properties={tone:{reflect:!0},heading:{},icon:{}};constructor(){super();this.tone="note"}static styles=[m,d`
      :host {
        display: block;
        margin: 0 0 var(--hc-space-6);
        --c: var(--hc-blue);
      }
      :host([tone='tip']) {
        --c: var(--hc-green);
      }
      :host([tone='warning']) {
        --c: var(--hc-orange);
      }
      :host([tone='danger']) {
        --c: var(--hc-red);
      }
      .callout {
        display: flex;
        gap: var(--hc-space-3);
        padding: var(--hc-space-4) var(--hc-space-5);
        border-left: 4px solid var(--c);
        border-radius: var(--hc-radius-lg);
        background: color-mix(in srgb, var(--c) 10%, var(--hc-surface));
        color: var(--hc-foreground);
        font-family: var(--hc-font-sans);
        font-size: var(--hc-text-md);
        line-height: var(--hc-leading-normal);
      }
      hc-icon {
        color: var(--c);
        margin-top: -1px;
      }
      .content {
        min-width: 0;
      }
      .heading {
        display: block;
        margin-bottom: 2px;
        font-weight: 700;
      }
      ::slotted(:first-child) {
        margin-top: 0;
      }
      ::slotted(:last-child) {
        margin-bottom: 0;
      }
    `];render(){let e=this.heading||this.querySelector('[slot="heading"]');return a`<div class="callout" part="callout" role="note">
      <hc-icon
        glyph=${this.icon||ui[this.tone]||"info"}
        size="28"
      ></hc-icon>
      <div class="content">
        ${e?a`<strong class="heading"
                ><slot name="heading">${this.heading}</slot></strong
              >`:l}
        <slot></slot>
      </div>
    </div>`}}class mt extends c{static properties={filename:{},language:{reflect:!0},nocopy:{type:Boolean},copied:{state:!0}};#e;constructor(){super();this.nocopy=!1,this.copied=!1}static styles=[m,d`
      :host {
        display: block;
        position: relative;
        margin: 0 0 var(--hc-space-6);
        border: 1px solid var(--hc-border);
        border-radius: var(--hc-radius-lg);
        background: var(--hc-surface);
        color: var(--hc-foreground);
        overflow: hidden;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--hc-space-2) var(--hc-space-4);
        border-bottom: 1px solid var(--hc-border);
        font-family: var(--hc-font-mono);
        font-size: 0.875rem;
        color: var(--hc-muted);
      }
      pre {
        margin: 0;
        padding: var(--hc-space-4) var(--hc-space-5);
        overflow-x: auto;
        font-family: var(--hc-font-mono);
        font-size: 0.9375rem;
        line-height: var(--hc-leading-normal);
        white-space: pre;
        tab-size: 2;
      }
      .copy {
        position: absolute;
        top: 8px;
        right: 8px;
        padding: 4px 12px;
        border: 1px solid var(--hc-border);
        border-radius: var(--hc-radius-pill);
        background: var(--hc-background);
        color: var(--hc-foreground);
        font-family: var(--hc-font-sans);
        font-size: 0.875rem;
        cursor: pointer;
        opacity: 0;
        transition: opacity var(--hc-duration-fast) var(--hc-ease-standard);
      }
      .header + pre .copy,
      :host([filename]) .copy {
        top: 5px;
        padding: 2px 10px;
      }
      :host(:hover) .copy,
      .copy:focus-visible,
      .copy.copied {
        opacity: 1;
      }
      .copy:focus-visible {
        ${y}
      }
      @media (hover: none) {
        .copy {
          opacity: 1;
        }
      }
    `];get code(){let e=(this.textContent??"").replace(/^\n+|\s+$/g,"").split(`
`),t=Math.min(...e.filter((r)=>r.trim()).map((r)=>r.match(/^\s*/)[0].length));return e.map((r)=>r.slice(Number.isFinite(t)?t:0)).join(`
`)}async#t(){try{await navigator.clipboard.writeText(this.code),this.copied=!0,clearTimeout(this.#e),this.#e=setTimeout(()=>this.copied=!1,1600)}catch{}}#r(){this.requestUpdate()}render(){return a`${this.filename?a`<div class="header"><span>${this.filename}</span></div>`:l}
      <pre part="pre"><code>${this.code}</code></pre>
      <slot hidden @slotchange=${this.#r}></slot>
      ${this.nocopy?l:a`<button
              class="copy ${this.copied?"copied":""}"
              part="copy"
              type="button"
              @click=${this.#t}
            >
              ${this.copied?"Copied!":"Copy"}
            </button>`}`}}h("hc-prose",ut);h("hc-callout",ft);h("hc-code",mt);var fi=["3d-rotate","admin","admin-badge","airdrop","align-center","align-left","align-right","analytics","android","angle","announcement","app-store","app-store-fill","apple","apps","archive","attachment","back","badge","badge-award","badge-check","badge-check-fill","badge-fill","bag","bag-add","bag-fill","bag-remove","bank","bank-account","bank-circle","battery","battery-bolt","battery-bolt-fill","battery-bolt-half","battery-exclamation","battery-fill","battery-half","bell","bell-fill","bell-off","bell-off-fill","bitbucket","bitbucket-fill","bluesky","bluesky-fill","bolt","bolt-circle","bolt-docs","bolt-stars","bounding-box","bounding-box-fill","briefcase","brightness-keyboard","brightness-keyboard-low","brightness-low","brightness-low-fill","broadcast","broadcast-pin","bug","bug-fill","calculator","calculator-fill","camera","camera-fill","capsule","captions","captions-fill","car","car-fill","card","card-add","card-list","card-text","channel","channel-private","channels","check-circle","check-circle-fill","checkbox","checkbox-checked","checkmark","checkmark-all","clipboard","clipboard-add","clipboard-analytics","clipboard-cancel","clipboard-like","clipboard-star","clipboard-text","clock","clock-fill","cloud","cloud-download","cloud-sun","cloud-sun-fill","cloud-upload","clubs","clubs-fill","code","community","compass","compass-fill","components","components-fill","contrast","controls","copy","copy-check","cpu","credit-card","credit-card-add","credit-card-back","credit-card-check","credit-card-exclamation","credit-card-forbidden","credit-card-like","credit-card-star","credit-card-transfer-in","credit-card-transfer-out","crosshairs","dashboard-meter","delete","diagram-2","diagram-3","dice","discord","discord-fill","docs","docs-fill","door-enter","door-leave","down","down-caret","down-fill","download","easel","easel-add","easel-add-fill","easel-analytics","easel-analytics-fill","easel-fill","easel-play","easel-play-fill","edit","email","email-bolted","email-check","email-exclamation","email-fill","email-forbidden","email-liked","email-move","email-new","email-starred","embed","emoji","enter","event-add","event-analytics","event-cancel","event-check","event-code","event-like","event-move","event-star","everything","expand","explore","extend-horizontal","extend-vertical","external","external-fill","facebook","facebook-fill","figma","figma-fill","filter","filter-fill","flag","flag-fill","flutter","flutter-fill","food","forbidden","form","form-clear","forward","freeze","friend","fullscreen","fullscreen-exit","game-controller","game-controller-wired","github","github-fill","gitlab","gitlab-fill","glasses","glasses-fill","google","google-fill","grid","grid-col-rows","grid-col-rows-fill","grid-cols","grid-cols-fill","grid-fill","grid-row-cols","grid-row-cols-fill","grid-rows","grid-rows-fill","group","hdd","hdd-rack","hdd-stack","headphones","headphones-fill","help","hexagon","hexagon-fill","history","home","houseplant","idea","important","important-fill","info","input-draw","input-edit","inserter","instagram","instagram-fill","javascript","javascript-fill","kotlin","kotlin-fill","laptop","laptop-fill","leader","leader-circle","leaders","lightbulb","lightbulb-fill","lightbulb-high","lightbulb-high-fill","lightbulb-low","lightbulb-low-fill","lightbulb-off","lightbulb-off-fill","like","like-fill","link","linkedin","linkedin-fill","list","list-bulleted","list-checked","list-checked-mixed","list-magic","list-unchecked","map-app","map-pin","markdown","mastodon","mastodon-fill","mastodon-outline","medium","medium-fill","meh","member-add","member-remove","mention","menu","message","message-conversation","message-exclamation","message-exclamation-fill","message-fill","message-new","message-simple","message-simple-fill","message-simple-new","messenger","messenger-fill","mic","mic-fill","mic-off","mic-off-fill","minus","minus-fill","moon","moon-cloud","moon-cloud-fill","moon-fill","moon-star","moon-star-fill","more","more-fill","move","mug","mug-fill","mug-hot","mug-hot-fill","mute","notification","notification-fill","notification-off","notification-off-fill","nut","package","package-seam","party","pause-circle","pause-circle-fill","payment","payment-docs","payment-transfer","paypal","paypal-fill","people-2","people-3","people-3-center","person","person-badge","person-badge-fill","person-card","phone","phone-bolt","phone-fill","phone-vibrate","photo","photo-fill","photos","photos-fill","pie-chart","pie-chart-fill","pin","pin-fill","play-circle","play-circle-fill","plus","plus-fill","plus-slash-minus","post","post-cancel","post-fill","print","privacy","private","private-fill","private-outline","private-unlocked","profile","profile-add","profile-check","profile-exclamation","profile-fill","profile-forbidden","profile-like","profile-star","purse","purse-fill","qr-code","quote","rainbow","relaxed","rep","reply","resources","right-caret","route","rss","rss-fill","sad","sam","search","search-fill","search-magic","search-magic-fill","send","send-fill","settings","share","shirt","shirt-fill","slack","slack-fill","solar","sort-horizontal","sort-vertical","star","star-fill","star-half","sticker","stopwatch","stopwatch-fill","sun","sun-fill","sunglasses","sunrise","sunrise-fill","support","support-fill","sus","swift","swift-fill","switch-off","switch-on","switches","switches-fill","switches-mixed","tablet","tablet-draw","tablet-fill","tent","tent-stars","terminal","terminal-add","terminal-add-fill","terminal-cancel","terminal-cancel-fill","terminal-check","terminal-check-fill","terminal-exclamation","terminal-exclamation-fill","terminal-fill","terminal-forbidden","terminal-forbidden-fill","terminal-like","terminal-like-fill","terminal-prompt","terminal-star","terminal-star-fill","thermometer","thermometer-fill","thermometer-half","thermometer-low","thread","threads","threads-fill","thumbsdown","thumbsdown-fill","thumbsup","thumbsup-fill","tiktok","tiktok-fill","timer","transactions","transfer-horizontal","transfer-vertical","transfers-horizontal","transfers-vertical","transit","transit-rails","transit-wheels","trophy","trophy-fill","tv","tv-cast","tv-cast-fill","tv-fill","twitch","twitch-fill","twitter","twitter-fill","twitterx","twitterx-fill","typescript","typescript-fill","typography","up","up-caret","up-fill","view","view-back","view-close","view-close-small","view-fill","view-forward","view-hide","view-reload","vr","vr-fill","wand","wand-stars","waveform","web","welcome","wifi","wind","windows","wine-glass","wine-glass-fill","youtube","youtube-fill","zoom-in","zoom-out"];export{Ye as HcBadge,We as HcButton,ft as HcCallout,je as HcCard,mt as HcCode,Je as HcContainer,qe as HcEmailSignup,dt as HcFooter,ht as HcFooterColumn,Xe as HcGradientText,et as HcGridPaper,Ge as HcHeading,fe as HcIcon,Fe as HcInput,Ke as HcKicker,lt as HcNav,ct as HcNavMenu,at as HcPolaroid,ut as HcProse,Qe as HcSection,nt as HcSticker,st as HcThemeToggle,tt as HcWave,it as THEME_CHANGE_EVENT,ps as THEME_STORAGE_KEY,fr as applyTheme,kt as breakpoints,oe as colors,gi as cssVar,_t as durations,xe as easings,be as fontSizes,bt as fontWeights,ge as fonts,ot as getThemePreference,fi as glyphNames,wt as gradients,se as kebab,F as layout,yt as letterSpacings,vt as lineHeights,v as palette,ve as radii,oi as registerGlyphs,ai as resolveTheme,mr as setTheme,ye as shadows,xt as space,yr as staticDeclarations,us as themeScript,$t as toCSS,bi as toTailwindCSS,mi as tokens,gr as watchSystemTheme};

//# debugId=08D0FE77057FA89B64756E2164756E21
//# sourceMappingURL=hackclub.js.map
