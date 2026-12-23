function e(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)Object.prototype.hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e}function t(e,t){return Array(t+1).join(e)}function n(e){return e.replace(/^\n*/,``)}function r(e){for(var t=e.length;t>0&&e[t-1]===`
`;)t--;return e.substring(0,t)}function i(e){return r(n(e))}var a=`ADDRESS.ARTICLE.ASIDE.AUDIO.BLOCKQUOTE.BODY.CANVAS.CENTER.DD.DIR.DIV.DL.DT.FIELDSET.FIGCAPTION.FIGURE.FOOTER.FORM.FRAMESET.H1.H2.H3.H4.H5.H6.HEADER.HGROUP.HR.HTML.ISINDEX.LI.MAIN.MENU.NAV.NOFRAMES.NOSCRIPT.OL.OUTPUT.P.PRE.SECTION.TABLE.TBODY.TD.TFOOT.TH.THEAD.TR.UL`.split(`.`);function o(e){return u(e,a)}var s=[`AREA`,`BASE`,`BR`,`COL`,`COMMAND`,`EMBED`,`HR`,`IMG`,`INPUT`,`KEYGEN`,`LINK`,`META`,`PARAM`,`SOURCE`,`TRACK`,`WBR`];function c(e){return u(e,s)}var l=[`A`,`TABLE`,`THEAD`,`TBODY`,`TFOOT`,`TH`,`TD`,`IFRAME`,`SCRIPT`,`AUDIO`,`VIDEO`];function u(e,t){return t.indexOf(e.nodeName)>=0}function d(e,t){return e.getElementsByTagName&&t.some(function(t){return e.getElementsByTagName(t).length})}var f=[[/\\/g,`\\\\`],[/\*/g,`\\*`],[/^-/g,`\\-`],[/^\+ /g,`\\+ `],[/^(=+)/g,`\\$1`],[/^(#{1,6}) /g,`\\$1 `],[/`/g,"\\`"],[/^~~~/g,`\\~~~`],[/\[/g,`\\[`],[/\]/g,`\\]`],[/^>/g,`\\>`],[/_/g,`\\_`],[/^(\d+)\. /g,`$1\\. `]];function p(e){return f.reduce(function(e,t){return e.replace(t[0],t[1])},e)}var m={};m.paragraph={filter:`p`,replacement:function(e){return`

`+e+`

`}},m.lineBreak={filter:`br`,replacement:function(e,t,n){return n.br+`
`}},m.heading={filter:[`h1`,`h2`,`h3`,`h4`,`h5`,`h6`],replacement:function(e,n,r){var i=Number(n.nodeName.charAt(1));if(r.headingStyle===`setext`&&i<3){var a=t(i===1?`=`:`-`,e.length);return`

`+e+`
`+a+`

`}return`

`+t(`#`,i)+` `+e+`

`}},m.blockquote={filter:`blockquote`,replacement:function(e){return e=i(e).replace(/^/gm,`> `),`

`+e+`

`}},m.list={filter:[`ul`,`ol`],replacement:function(e,t){var n=t.parentNode;return n.nodeName===`LI`&&n.lastElementChild===t?`
`+e:`

`+e+`

`}},m.listItem={filter:`li`,replacement:function(e,t,n){var r=n.bulletListMarker+`   `,a=t.parentNode;if(a.nodeName===`OL`){var o=a.getAttribute(`start`),s=Array.prototype.indexOf.call(a.children,t);r=(o?Number(o)+s:s+1)+`.  `}var c=/\n$/.test(e);return e=i(e)+(c?`
`:``),e=e.replace(/\n/gm,`
`+` `.repeat(r.length)),r+e+(t.nextSibling?`
`:``)}},m.indentedCodeBlock={filter:function(e,t){return t.codeBlockStyle===`indented`&&e.nodeName===`PRE`&&e.firstChild&&e.firstChild.nodeName===`CODE`},replacement:function(e,t,n){return`

    `+t.firstChild.textContent.replace(/\n/g,`
    `)+`

`}},m.fencedCodeBlock={filter:function(e,t){return t.codeBlockStyle===`fenced`&&e.nodeName===`PRE`&&e.firstChild&&e.firstChild.nodeName===`CODE`},replacement:function(e,n,r){for(var i=((n.firstChild.getAttribute(`class`)||``).match(/language-(\S+)/)||[null,``])[1],a=n.firstChild.textContent,o=r.fence.charAt(0),s=3,c=RegExp(`^`+o+`{3,}`,`gm`),l;l=c.exec(a);)l[0].length>=s&&(s=l[0].length+1);var u=t(o,s);return`

`+u+i+`
`+a.replace(/\n$/,``)+`
`+u+`

`}},m.horizontalRule={filter:`hr`,replacement:function(e,t,n){return`

`+n.hr+`

`}},m.inlineLink={filter:function(e,t){return t.linkStyle===`inlined`&&e.nodeName===`A`&&e.getAttribute(`href`)},replacement:function(e,t){var n=g(t.getAttribute(`href`)),r=_(h(t.getAttribute(`title`))),i=r?` "`+r+`"`:``;return`[`+e+`](`+n+i+`)`}},m.referenceLink={filter:function(e,t){return t.linkStyle===`referenced`&&e.nodeName===`A`&&e.getAttribute(`href`)},replacement:function(e,t,n){var r=g(t.getAttribute(`href`)),i=h(t.getAttribute(`title`));i&&=` "`+_(i)+`"`;var a,o;switch(n.linkReferenceStyle){case`collapsed`:a=`[`+e+`][]`,o=`[`+e+`]: `+r+i;break;case`shortcut`:a=`[`+e+`]`,o=`[`+e+`]: `+r+i;break;default:var s=this.references.length+1;a=`[`+e+`][`+s+`]`,o=`[`+s+`]: `+r+i}return this.references.push(o),a},references:[],append:function(e){var t=``;return this.references.length&&(t=`

`+this.references.join(`
`)+`

`,this.references=[]),t}},m.emphasis={filter:[`em`,`i`],replacement:function(e,t,n){return e.trim()?n.emDelimiter+e+n.emDelimiter:``}},m.strong={filter:[`strong`,`b`],replacement:function(e,t,n){return e.trim()?n.strongDelimiter+e+n.strongDelimiter:``}},m.code={filter:function(e){var t=e.previousSibling||e.nextSibling,n=e.parentNode.nodeName===`PRE`&&!t;return e.nodeName===`CODE`&&!n},replacement:function(e){if(!e)return``;e=e.replace(/\r?\n|\r/g,` `);for(var t=/^`|^ .*?[^ ].* $|`$/.test(e)?` `:``,n="`",r=e.match(/`+/gm)||[];r.indexOf(n)!==-1;)n+="`";return n+t+e+t+n}},m.image={filter:`img`,replacement:function(e,t){var n=p(h(t.getAttribute(`alt`))),r=g(t.getAttribute(`src`)||``),i=h(t.getAttribute(`title`)),a=i?` "`+_(i)+`"`:``;return r?`![`+n+`](`+r+a+`)`:``}};function h(e){return e?e.replace(/(\n+\s*)+/g,`
`):``}function g(e){var t=e.replace(/([<>()])/g,`\\$1`);return t.indexOf(` `)>=0?`<`+t+`>`:t}function _(e){return e.replace(/"/g,`\\"`)}function v(e){for(var t in this.options=e,this._keep=[],this._remove=[],this.blankRule={replacement:e.blankReplacement},this.keepReplacement=e.keepReplacement,this.defaultRule={replacement:e.defaultReplacement},this.array=[],e.rules)this.array.push(e.rules[t])}v.prototype={add:function(e,t){this.array.unshift(t)},keep:function(e){this._keep.unshift({filter:e,replacement:this.keepReplacement})},remove:function(e){this._remove.unshift({filter:e,replacement:function(){return``}})},forNode:function(e){if(e.isBlank)return this.blankRule;var t;return(t=y(this.array,e,this.options))||(t=y(this._keep,e,this.options))||(t=y(this._remove,e,this.options))?t:this.defaultRule},forEach:function(e){for(var t=0;t<this.array.length;t++)e(this.array[t],t)}};function y(e,t,n){for(var r=0;r<e.length;r++){var i=e[r];if(b(i,t,n))return i}}function b(e,t,n){var r=e.filter;if(typeof r==`string`){if(r===t.nodeName.toLowerCase())return!0}else if(Array.isArray(r)){if(r.indexOf(t.nodeName.toLowerCase())>-1)return!0}else if(typeof r==`function`){if(r.call(e,t,n))return!0}else throw TypeError("`filter` needs to be a string, array, or function")}function x(e){var t=e.element,n=e.isBlock,r=e.isVoid,i=e.isPre||function(e){return e.nodeName===`PRE`};if(t.firstChild&&!i(t)){for(var a=null,o=!1,s=null,c=C(s,t,i);c!==t;){if(c.nodeType===3||c.nodeType===4){var l=c.data.replace(/[ \r\n\t]+/g,` `);if(a&&!/ $/.test(a.data)||o||l[0]!==` `||(l=l.substr(1)),!l){c=S(c);continue}c.data=l,a=c}else if(c.nodeType===1)n(c)||c.nodeName===`BR`?(a&&(a.data=a.data.replace(/ $/,``)),a=null,o=!1):r(c)||i(c)?(a=null,o=!0):a&&(o=!1);else{c=S(c);continue}var u=C(s,c,i);s=c,c=u}a&&(a.data=a.data.replace(/ $/,``),a.data||S(a))}}function S(e){var t=e.nextSibling||e.parentNode;return e.parentNode.removeChild(e),t}function C(e,t,n){return e&&e.parentNode===t||n(t)?t.nextSibling||t.parentNode:t.firstChild||t.nextSibling||t.parentNode}var w=typeof window<`u`?window:{};function T(){var e=!1;try{document.implementation.createHTMLDocument(``).open()}catch{w.ActiveXObject&&(e=!0)}return e}var E=function(){var e=w.DOMParser,t=!1;try{new e().parseFromString(``,`text/html`)&&(t=!0)}catch{}return t}()?w.DOMParser:function(){var e=function(){};return T()?e.prototype.parseFromString=function(e){var t=new window.ActiveXObject(`htmlfile`);return t.designMode=`on`,t.open(),t.write(e),t.close(),t}:e.prototype.parseFromString=function(e){var t=document.implementation.createHTMLDocument(``);return t.open(),t.write(e),t.close(),t},e}();function D(e,t){var n=typeof e==`string`?(O||=new E).parseFromString(`<x-turndown id="turndown-root">`+e+`</x-turndown>`,`text/html`).getElementById(`turndown-root`):e.cloneNode(!0);return x({element:n,isBlock:o,isVoid:c,isPre:t.preformattedCode?k:null}),n}var O;function k(e){return e.nodeName===`PRE`||e.nodeName===`CODE`}function A(e,t){return e.isBlock=o(e),e.isCode=e.nodeName===`CODE`||e.parentNode.isCode,e.isBlank=!c(e)&&!function(e){return u(e,l)}(e)&&/^\s*$/i.test(e.textContent)&&!function(e){return d(e,s)}(e)&&!function(e){return d(e,l)}(e),e.flankingWhitespace=j(e,t),e}function j(e,t){if(e.isBlock||t.preformattedCode&&e.isCode)return{leading:``,trailing:``};var n=function(e){var t=e.match(/^(([ \t\r\n]*)(\s*))(?:(?=\S)[\s\S]*\S)?((\s*?)([ \t\r\n]*))$/);return{leading:t[1],leadingAscii:t[2],leadingNonAscii:t[3],trailing:t[4],trailingNonAscii:t[5],trailingAscii:t[6]}}(e.textContent);return n.leadingAscii&&M(`left`,e,t)&&(n.leading=n.leadingNonAscii),n.trailingAscii&&M(`right`,e,t)&&(n.trailing=n.trailingNonAscii),{leading:n.leading,trailing:n.trailing}}function M(e,t,n){var r,i,a;return e===`left`?(r=t.previousSibling,i=/ $/):(r=t.nextSibling,i=/^ /),r&&(r.nodeType===3?a=i.test(r.nodeValue):n.preformattedCode&&r.nodeName===`CODE`?a=!1:r.nodeType===1&&!o(r)&&(a=i.test(r.textContent))),a}var N=Array.prototype.reduce;function P(t){if(!(this instanceof P))return new P(t);var n={rules:m,headingStyle:`setext`,hr:`* * *`,bulletListMarker:`*`,codeBlockStyle:`indented`,fence:"```",emDelimiter:`_`,strongDelimiter:`**`,linkStyle:`inlined`,linkReferenceStyle:`full`,br:`  `,preformattedCode:!1,blankReplacement:function(e,t){return t.isBlock?`

`:``},keepReplacement:function(e,t){return t.isBlock?`

`+t.outerHTML+`

`:t.outerHTML},defaultReplacement:function(e,t){return t.isBlock?`

`+e+`

`:e}};this.options=e({},n,t),this.rules=new v(this.options)}P.prototype={turndown:function(e){if(e==null||typeof e!=`string`&&(!e.nodeType||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11))throw TypeError(e+` is not a string, or an element/document/fragment node.`);if(e===``)return``;var t=F.call(this,new D(e,this.options));return I.call(this,t)},use:function(e){if(Array.isArray(e))for(var t=0;t<e.length;t++)this.use(e[t]);else if(typeof e==`function`)e(this);else throw TypeError(`plugin must be a Function or an Array of Functions`);return this},addRule:function(e,t){return this.rules.add(e,t),this},keep:function(e){return this.rules.keep(e),this},remove:function(e){return this.rules.remove(e),this},escape:function(e){return p(e)}};function F(e){var t=this;return N.call(e.childNodes,function(e,n){n=new A(n,t.options);var r=``;return n.nodeType===3?r=n.isCode?n.nodeValue:t.escape(n.nodeValue):n.nodeType===1&&(r=L.call(t,n)),R(e,r),e},[])}function I(e){var t=this;return this.rules.forEach(function(n){typeof n.append==`function`&&R(e,n.append(t.options))}),e.join(``).replace(/^[\t\r\n]+/,``).replace(/[\t\r\n\s]+$/,``)}function L(e){var t=this.rules.forNode(e),n=F.call(this,e).join(``),r=e.flankingWhitespace;return(r.leading||r.trailing)&&(n=n.trim()),r.leading+t.replacement(n,e,this.options)+r.trailing}function R(e,t){var i=e.pop()||``,a=r(i),o=n(t),s=Math.max(i.length-a.length,t.length-o.length),c=`

`.substring(0,s);a&&e.push(a),c&&e.push(c),o&&e.push(o)}export{P as default};