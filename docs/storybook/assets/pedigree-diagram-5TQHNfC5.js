import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{t}from"./jsx-runtime-BB9-612F.js";import{n,t as r}from"./utils-BWvAN0j0.js";import{n as i,t as a}from"./i18n-Dyf2KFiM.js";import{A as o,B as s,C as c,D as l,E as u,F as d,H as f,I as p,L as m,M as h,N as ee,O as te,P as ne,R as g,S as re,T as ie,U as ae,V as oe,W as se,_ as ce,a as le,b as ue,c as de,d as fe,f as pe,g as me,h as he,i as ge,j as _e,k as ve,l as ye,m as be,n as _,o as v,p as y,r as b,s as x,t as S,u as C,v as w,w as T,x as E,y as D,z as O}from"./pedigree-unknown-proband-icon-e6WnG82Y.js";import{i as k,n as A,r as j,t as M}from"./pedigree-male-not-affected-icon-XJVK81p5.js";import{n as N,r as xe,t as Se}from"./genotype-quality-indicator-CUn0oADQ.js";function P(e){return e.isSequenced===!1?void 0:e.genotypeQuality}function Ce(e){return e.isProband?e.isAffected?`probandAffected`:`proband`:e.isSequenced===!1?e.isAffected?`affectedNotSequenced`:`notSequenced`:e.isAffected?`affected`:e.isDeceased?`deceased`:e.isCarrier?`carrier`:`notAffected`}function F({member:e,x:t,y:n}){let i=e.status===`error`,a=R[e.sex][Ce(e)],o=P(e),s=n+J+q;return(0,L.jsxs)(`g`,{children:[(0,L.jsx)(a,{size:z,x:t-z/2,y:n-z/2,className:i?`text-destructive`:`text-foreground`}),(0,L.jsx)(`text`,{x:t,y:n+J,textAnchor:`middle`,className:r(`text-sm`,{"fill-destructive font-semibold":i,"fill-foreground":!i,"font-semibold":e.isProband}),children:e.label}),e.sublabel&&o===void 0&&(0,L.jsx)(`text`,{x:t,y:s,textAnchor:`middle`,className:`fill-muted-foreground text-xs`,children:e.sublabel}),o!==void 0&&(0,L.jsx)(`foreignObject`,{x:t-U/2,y:s-X,width:U,height:q,className:`overflow-visible`,children:(0,L.jsxs)(`div`,{className:`flex items-center justify-center gap-1 whitespace-nowrap text-xs text-muted-foreground`,children:[e.sublabel&&(0,L.jsxs)(L.Fragment,{children:[(0,L.jsx)(`span`,{children:e.sublabel}),(0,L.jsx)(`span`,{children:`·`})]}),(0,L.jsx)(Se,{value:o,variant:`inline`,isFocusable:!1})]})})]})}function we(e,t){let n=t(`a11y.pedigree.proband`),r=e.label.toLowerCase().includes(n.toLowerCase()),i=P(e);return[e.label,e.sublabel,i!==void 0&&`${t(`common.genotype_quality.label`)} ${Math.round(i)} (${N(i,t)})`,t(Q[e.sex]),e.isProband&&!r&&n,e.isAffected?t(`a11y.pedigree.affected`):t(`a11y.pedigree.not_affected`),e.isCarrier&&t(`a11y.pedigree.carrier`),e.isDeceased&&t(`a11y.pedigree.deceased`),e.isSequenced===!1&&!e.sublabel&&t(`a11y.pedigree.not_sequenced`),e.status===`error`&&t(`a11y.pedigree.failed`)].filter(Boolean).join(`, `)}function I({father:e,mother:t,offspring:n,className:r}){let{t:a}=i(),o=!!(e||t),s=Math.max(n.length-1,0)*H,c=Math.max(s,o?V:0)+U,l=c/2,u=l-V/2,d=l+V/2,f=o?K:W,p=n.map((e,t)=>l-s/2+t*H),m=f+Y,h=[e,t,...n].filter(e=>!!e);return(0,L.jsxs)(`div`,{className:r,children:[(0,L.jsxs)(`svg`,{"aria-hidden":!0,width:c,height:m,viewBox:`0 0 ${c} ${m}`,className:`max-w-full overflow-visible`,children:[o&&(0,L.jsxs)(`g`,{className:Z,strokeWidth:2,children:[(0,L.jsx)(`line`,{x1:e?u+B[e.sex]:l,y1:W,x2:t?d-B[t.sex]:l,y2:W}),n.length===1&&(0,L.jsx)(`line`,{x1:l,y1:W,x2:l,y2:f-B[n[0].sex]}),n.length>1&&(0,L.jsxs)(L.Fragment,{children:[(0,L.jsx)(`line`,{x1:l,y1:W,x2:l,y2:G}),(0,L.jsx)(`line`,{x1:p[0],y1:G,x2:p[p.length-1],y2:G}),n.map((e,t)=>(0,L.jsx)(`line`,{x1:p[t],y1:G,x2:p[t],y2:f-B[e.sex]},e.key))]})]}),e&&(0,L.jsx)(F,{member:e,x:u,y:W}),t&&(0,L.jsx)(F,{member:t,x:d,y:W}),n.map((e,t)=>(0,L.jsx)(F,{member:e,x:p[t],y:f},e.key))]}),(0,L.jsx)(`ul`,{className:`sr-only`,"aria-label":a(`a11y.pedigree.members`),children:h.map(e=>(0,L.jsx)(`li`,{children:we(e,a)},e.key))})]})}var L,R,z,B,V,H,U,W,G,K,q,J,Y,X,Z,Q;function $(){return($=e((()=>{se(),f(),s(),g(),k(),p(),ne(),h(),o(),te(),u(),T(),A(),re(),ue(),w(),me(),be(),pe(),C(),de(),v(),ge(),_(),xe(),a(),n(),L=t(),R={male:{notAffected:M,affected:ve,carrier:ie,deceased:c,notSequenced:E,affectedNotSequenced:l,proband:ce,probandAffected:D},female:{notAffected:j,affected:ae,carrier:O,deceased:m,notSequenced:d,affectedNotSequenced:oe,proband:_e,probandAffected:ee},unknown:{notAffected:x,affected:he,carrier:fe,deceased:ye,notSequenced:le,affectedNotSequenced:y,proband:S,probandAffected:b}},z=36,B={male:15,female:15,unknown:z/2},V=180,H=140,U=140,W=24,G=96,K=132,q=18,J=36,Y=62,X=13,Z=`stroke-muted-foreground`,Q={male:`a11y.pedigree.male`,female:`a11y.pedigree.female`,unknown:`a11y.pedigree.unknown_sex`},I.__docgenInfo={description:``,methods:[],displayName:`PedigreeDiagram`,props:{father:{required:!1,tsType:{name:`signature`,type:`object`,raw:`{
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
  /** Shown after the sublabel, never for a member that is not sequenced */
  genotypeQuality?: number;
}`,signature:{properties:[{key:`key`,value:{name:`string`,required:!0}},{key:`label`,value:{name:`string`,required:!0},description:`Already translated relation, e.g. "Mother"`},{key:`sublabel`,value:{name:`string`,required:!1},description:`Second line, e.g. the sample id or "Not sequenced"`},{key:`sex`,value:{name:`union`,raw:`'male' | 'female' | 'unknown'`,elements:[{name:`literal`,value:`'male'`},{name:`literal`,value:`'female'`},{name:`literal`,value:`'unknown'`}],required:!0}},{key:`isProband`,value:{name:`boolean`,required:!1}},{key:`isAffected`,value:{name:`boolean`,required:!1}},{key:`isCarrier`,value:{name:`boolean`,required:!1}},{key:`isDeceased`,value:{name:`boolean`,required:!1}},{key:`isSequenced`,value:{name:`boolean`,required:!1},description:`Not sequenced members get a dashed symbol`},{key:`status`,value:{name:`literal`,value:`'error'`,required:!1}},{key:`genotypeQuality`,value:{name:`number`,required:!1},description:`Shown after the sublabel, never for a member that is not sequenced`}]}},description:``},mother:{required:!1,tsType:{name:`signature`,type:`object`,raw:`{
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
  /** Shown after the sublabel, never for a member that is not sequenced */
  genotypeQuality?: number;
}`,signature:{properties:[{key:`key`,value:{name:`string`,required:!0}},{key:`label`,value:{name:`string`,required:!0},description:`Already translated relation, e.g. "Mother"`},{key:`sublabel`,value:{name:`string`,required:!1},description:`Second line, e.g. the sample id or "Not sequenced"`},{key:`sex`,value:{name:`union`,raw:`'male' | 'female' | 'unknown'`,elements:[{name:`literal`,value:`'male'`},{name:`literal`,value:`'female'`},{name:`literal`,value:`'unknown'`}],required:!0}},{key:`isProband`,value:{name:`boolean`,required:!1}},{key:`isAffected`,value:{name:`boolean`,required:!1}},{key:`isCarrier`,value:{name:`boolean`,required:!1}},{key:`isDeceased`,value:{name:`boolean`,required:!1}},{key:`isSequenced`,value:{name:`boolean`,required:!1},description:`Not sequenced members get a dashed symbol`},{key:`status`,value:{name:`literal`,value:`'error'`,required:!1}},{key:`genotypeQuality`,value:{name:`number`,required:!1},description:`Shown after the sublabel, never for a member that is not sequenced`}]}},description:``},offspring:{required:!0,tsType:{name:`Array`,elements:[{name:`signature`,type:`object`,raw:`{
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
  /** Shown after the sublabel, never for a member that is not sequenced */
  genotypeQuality?: number;
}`,signature:{properties:[{key:`key`,value:{name:`string`,required:!0}},{key:`label`,value:{name:`string`,required:!0},description:`Already translated relation, e.g. "Mother"`},{key:`sublabel`,value:{name:`string`,required:!1},description:`Second line, e.g. the sample id or "Not sequenced"`},{key:`sex`,value:{name:`union`,raw:`'male' | 'female' | 'unknown'`,elements:[{name:`literal`,value:`'male'`},{name:`literal`,value:`'female'`},{name:`literal`,value:`'unknown'`}],required:!0}},{key:`isProband`,value:{name:`boolean`,required:!1}},{key:`isAffected`,value:{name:`boolean`,required:!1}},{key:`isCarrier`,value:{name:`boolean`,required:!1}},{key:`isDeceased`,value:{name:`boolean`,required:!1}},{key:`isSequenced`,value:{name:`boolean`,required:!1},description:`Not sequenced members get a dashed symbol`},{key:`status`,value:{name:`literal`,value:`'error'`,required:!1}},{key:`genotypeQuality`,value:{name:`number`,required:!1},description:`Shown after the sublabel, never for a member that is not sequenced`}]}}],raw:`PedigreeMember[]`},description:``},className:{required:!1,tsType:{name:`string`},description:``}}}})))()}export{$ as n,I as t};