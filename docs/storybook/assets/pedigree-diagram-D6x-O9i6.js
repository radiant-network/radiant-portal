import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{t}from"./jsx-runtime-BB9-612F.js";import{n,t as r}from"./utils-BWvAN0j0.js";import{n as i,t as a}from"./i18n-Dyf2KFiM.js";import{A as o,B as s,C as c,D as l,E as u,F as d,H as f,I as p,L as m,M as h,N as ee,O as te,P as ne,R as re,S as ie,T as ae,U as oe,V as se,W as ce,_ as g,a as _,b as le,c as ue,d as de,f as fe,g as pe,h as me,i as he,j as ge,k as _e,l as v,m as y,n as b,o as x,p as S,r as C,s as w,t as T,u as E,v as D,w as O,x as k,y as A,z as j}from"./pedigree-unknown-proband-icon-e6WnG82Y.js";import{i as M,n as ve,r as N,t as P}from"./pedigree-male-not-affected-icon-XJVK81p5.js";function F(e){return e.isProband?e.isAffected?`probandAffected`:`proband`:e.isSequenced===!1?e.isAffected?`affectedNotSequenced`:`notSequenced`:e.isAffected?`affected`:e.isDeceased?`deceased`:e.isCarrier?`carrier`:`notAffected`}function I({member:e,x:t,y:n}){let i=e.status===`error`,a=z[e.sex][F(e)];return(0,R.jsxs)(`g`,{children:[(0,R.jsx)(a,{size:B,x:t-B/2,y:n-B/2,className:i?`text-destructive`:`text-foreground`}),(0,R.jsx)(`text`,{x:t,y:n+Y,textAnchor:`middle`,className:r(`text-sm`,{"fill-destructive font-semibold":i,"fill-foreground":!i,"font-semibold":e.isProband}),children:e.label}),e.sublabel&&(0,R.jsx)(`text`,{x:t,y:n+Y+J,textAnchor:`middle`,className:`fill-muted-foreground text-xs`,children:e.sublabel})]})}function ye(e,t){let n=t(`a11y.pedigree.proband`),r=e.label.toLowerCase().includes(n.toLowerCase());return[e.label,e.sublabel,t(Q[e.sex]),e.isProband&&!r&&n,e.isAffected?t(`a11y.pedigree.affected`):t(`a11y.pedigree.not_affected`),e.isCarrier&&t(`a11y.pedigree.carrier`),e.isDeceased&&t(`a11y.pedigree.deceased`),e.isSequenced===!1&&!e.sublabel&&t(`a11y.pedigree.not_sequenced`),e.status===`error`&&t(`a11y.pedigree.failed`)].filter(Boolean).join(`, `)}function L({father:e,mother:t,offspring:n,className:r}){let{t:a}=i(),o=!!(e||t),s=Math.max(n.length-1,0)*U,c=Math.max(s,o?H:0)+W,l=c/2,u=l-H/2,d=l+H/2,f=o?q:G,p=n.map((e,t)=>l-s/2+t*U),m=f+X,h=[e,t,...n].filter(e=>!!e);return(0,R.jsxs)(`div`,{className:r,children:[(0,R.jsxs)(`svg`,{"aria-hidden":!0,width:c,height:m,viewBox:`0 0 ${c} ${m}`,className:`max-w-full overflow-visible`,children:[o&&(0,R.jsxs)(`g`,{className:Z,strokeWidth:2,children:[(0,R.jsx)(`line`,{x1:e?u+V[e.sex]:l,y1:G,x2:t?d-V[t.sex]:l,y2:G}),n.length===1&&(0,R.jsx)(`line`,{x1:l,y1:G,x2:l,y2:f-V[n[0].sex]}),n.length>1&&(0,R.jsxs)(R.Fragment,{children:[(0,R.jsx)(`line`,{x1:l,y1:G,x2:l,y2:K}),(0,R.jsx)(`line`,{x1:p[0],y1:K,x2:p[p.length-1],y2:K}),n.map((e,t)=>(0,R.jsx)(`line`,{x1:p[t],y1:K,x2:p[t],y2:f-V[e.sex]},e.key))]})]}),e&&(0,R.jsx)(I,{member:e,x:u,y:G}),t&&(0,R.jsx)(I,{member:t,x:d,y:G}),n.map((e,t)=>(0,R.jsx)(I,{member:e,x:p[t],y:f},e.key))]}),(0,R.jsx)(`ul`,{className:`sr-only`,"aria-label":a(`a11y.pedigree.members`),children:h.map(e=>(0,R.jsx)(`li`,{children:ye(e,a)},e.key))})]})}var R,z,B,V,H,U,W,G,K,q,J,Y,X,Z,Q;function $(){return($=e((()=>{ce(),f(),s(),re(),M(),p(),ne(),h(),o(),te(),u(),O(),ve(),ie(),le(),D(),pe(),y(),fe(),E(),ue(),x(),he(),b(),a(),n(),R=t(),z={male:{notAffected:P,affected:_e,carrier:ae,deceased:c,notSequenced:k,affectedNotSequenced:l,proband:g,probandAffected:A},female:{notAffected:N,affected:oe,carrier:j,deceased:m,notSequenced:d,affectedNotSequenced:se,proband:ge,probandAffected:ee},unknown:{notAffected:w,affected:me,carrier:de,deceased:v,notSequenced:_,affectedNotSequenced:S,proband:T,probandAffected:C}},B=36,V={male:15,female:15,unknown:B/2},H=180,U=140,W=140,G=24,K=96,q=132,J=18,Y=36,X=62,Z=`stroke-muted-foreground`,Q={male:`a11y.pedigree.male`,female:`a11y.pedigree.female`,unknown:`a11y.pedigree.unknown_sex`},L.__docgenInfo={description:``,methods:[],displayName:`PedigreeDiagram`,props:{father:{required:!1,tsType:{name:`signature`,type:`object`,raw:`{
  key: string;
  /** Already translated relation, e.g. "Mother" */
  label: string;
  /** Second line, e.g. the sample id or "Not sequenced" */
  sublabel?: string;
  sex: PedigreeSex;
  isProband?: boolean;
  isAffected?: boolean;
  isCarrier?: boolean;
  isDeceased?: boolean;
  /** Not sequenced members get a dashed symbol */
  isSequenced?: boolean;
  status?: 'error';
}`,signature:{properties:[{key:`key`,value:{name:`string`,required:!0}},{key:`label`,value:{name:`string`,required:!0},description:`Already translated relation, e.g. "Mother"`},{key:`sublabel`,value:{name:`string`,required:!1},description:`Second line, e.g. the sample id or "Not sequenced"`},{key:`sex`,value:{name:`union`,raw:`'male' | 'female' | 'unknown'`,elements:[{name:`literal`,value:`'male'`},{name:`literal`,value:`'female'`},{name:`literal`,value:`'unknown'`}],required:!0}},{key:`isProband`,value:{name:`boolean`,required:!1}},{key:`isAffected`,value:{name:`boolean`,required:!1}},{key:`isCarrier`,value:{name:`boolean`,required:!1}},{key:`isDeceased`,value:{name:`boolean`,required:!1}},{key:`isSequenced`,value:{name:`boolean`,required:!1},description:`Not sequenced members get a dashed symbol`},{key:`status`,value:{name:`literal`,value:`'error'`,required:!1}}]}},description:``},mother:{required:!1,tsType:{name:`signature`,type:`object`,raw:`{
  key: string;
  /** Already translated relation, e.g. "Mother" */
  label: string;
  /** Second line, e.g. the sample id or "Not sequenced" */
  sublabel?: string;
  sex: PedigreeSex;
  isProband?: boolean;
  isAffected?: boolean;
  isCarrier?: boolean;
  isDeceased?: boolean;
  /** Not sequenced members get a dashed symbol */
  isSequenced?: boolean;
  status?: 'error';
}`,signature:{properties:[{key:`key`,value:{name:`string`,required:!0}},{key:`label`,value:{name:`string`,required:!0},description:`Already translated relation, e.g. "Mother"`},{key:`sublabel`,value:{name:`string`,required:!1},description:`Second line, e.g. the sample id or "Not sequenced"`},{key:`sex`,value:{name:`union`,raw:`'male' | 'female' | 'unknown'`,elements:[{name:`literal`,value:`'male'`},{name:`literal`,value:`'female'`},{name:`literal`,value:`'unknown'`}],required:!0}},{key:`isProband`,value:{name:`boolean`,required:!1}},{key:`isAffected`,value:{name:`boolean`,required:!1}},{key:`isCarrier`,value:{name:`boolean`,required:!1}},{key:`isDeceased`,value:{name:`boolean`,required:!1}},{key:`isSequenced`,value:{name:`boolean`,required:!1},description:`Not sequenced members get a dashed symbol`},{key:`status`,value:{name:`literal`,value:`'error'`,required:!1}}]}},description:``},offspring:{required:!0,tsType:{name:`Array`,elements:[{name:`signature`,type:`object`,raw:`{
  key: string;
  /** Already translated relation, e.g. "Mother" */
  label: string;
  /** Second line, e.g. the sample id or "Not sequenced" */
  sublabel?: string;
  sex: PedigreeSex;
  isProband?: boolean;
  isAffected?: boolean;
  isCarrier?: boolean;
  isDeceased?: boolean;
  /** Not sequenced members get a dashed symbol */
  isSequenced?: boolean;
  status?: 'error';
}`,signature:{properties:[{key:`key`,value:{name:`string`,required:!0}},{key:`label`,value:{name:`string`,required:!0},description:`Already translated relation, e.g. "Mother"`},{key:`sublabel`,value:{name:`string`,required:!1},description:`Second line, e.g. the sample id or "Not sequenced"`},{key:`sex`,value:{name:`union`,raw:`'male' | 'female' | 'unknown'`,elements:[{name:`literal`,value:`'male'`},{name:`literal`,value:`'female'`},{name:`literal`,value:`'unknown'`}],required:!0}},{key:`isProband`,value:{name:`boolean`,required:!1}},{key:`isAffected`,value:{name:`boolean`,required:!1}},{key:`isCarrier`,value:{name:`boolean`,required:!1}},{key:`isDeceased`,value:{name:`boolean`,required:!1}},{key:`isSequenced`,value:{name:`boolean`,required:!1},description:`Not sequenced members get a dashed symbol`},{key:`status`,value:{name:`literal`,value:`'error'`,required:!1}}]}}],raw:`PedigreeMember[]`},description:``},className:{required:!1,tsType:{name:`string`},description:``}}}})))()}export{$ as n,L as t};