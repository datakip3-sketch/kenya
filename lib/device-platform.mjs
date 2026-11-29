// Store a coarse device category and OS only; never retain raw user-agent strings.
export function devicePlatform(userAgent='',platformHint=''){
 const ua=String(userAgent),hint=String(platformHint).replaceAll('"','').toLowerCase();
 const android=/android/i.test(ua)||hint==='android';
 const ios=/iphone|ipad|ipod/i.test(ua)||hint==='ios';
 const os=android?'Android':ios?'iOS':/windows/i.test(ua)||hint==='windows'?'Windows':/cros/i.test(ua)||hint==='chrome os'?'ChromeOS':/macintosh|mac os x/i.test(ua)||hint==='macos'?'macOS':/linux/i.test(ua)||hint==='linux'?'Linux':'Unknown';
 const type=/ipad|tablet/i.test(ua)||android&&!/mobile/i.test(ua)?'Tablet':/mobile|iphone|ipod/i.test(ua)||android?'Mobile':'Desktop / other';
 return type+' · '+os;
}
