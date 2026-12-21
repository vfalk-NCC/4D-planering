
let out;
export function hostTake() { const value = out; out = undefined; return value; }
export function hostReflectGet(target, key) { out = Reflect.get(target, key); }
export function hostCall0(callee, receiver) { out = callee.call(receiver); }
export function hostCall1(callee, receiver, arg) { out = callee.call(receiver, arg); }
