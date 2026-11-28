/** @type {import('tailwindcss').Config} */
export default {
 content:['./app/**/*.{js,jsx,ts,tsx,mdx}','./components/**/*.{js,jsx,ts,tsx,mdx}'],
 prefix:'tw-',
 corePlugins:{preflight:false},
 theme:{extend:{colors:{brand:{ink:'#17252A',deep:'#2B7A78',accent:'#3AAFA9',mint:'#DEF2F1',white:'#FEFFFF',canvas:'#F3F9F8',border:'#D6E7E6',muted:'#51696B'}},fontFamily:{sans:['Urbanist','system-ui','sans-serif']},boxShadow:{surface:'0 2px 6px rgba(23,37,42,.035), 0 10px 26px rgba(23,37,42,.035)',lift:'0 14px 32px rgba(43,122,120,.12)',overlay:'0 20px 55px rgba(23,37,42,.18)'},borderRadius:{panel:'16px'}}},plugins:[]
};
