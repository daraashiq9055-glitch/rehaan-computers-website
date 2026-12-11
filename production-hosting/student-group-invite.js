export function mayRequestBoysInvite(gender){
 return ['male','boy','boys'].includes(String(gender??'').trim().toLowerCase());
}
export function verifiedGroupInvite(value){
 return typeof value==='string'&&/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{16,32}$/.test(value)?value:'';
}
