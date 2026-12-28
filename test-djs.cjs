// firebase emulators:exec --project demo-mashup --only firestore,storage "node test-djs.cjs"
const assert = require('node:assert/strict');
const {initializeApp} = require('firebase/app');
const {getFirestore,connectFirestoreEmulator,doc,setDoc,getDoc,terminate} = require('firebase/firestore');
const host = process.env.FIRESTORE_EMULATOR_HOST;
assert.match(host || '', /^(localhost|127[.]0[.]0[.]1):[0-9]+$/);
const projectId = 'demo-mashup';
const clients = [];
function client(uid) {
  const db = getFirestore(initializeApp({projectId}, uid || 'visitor'));
  connectFirestoreEmulator(db, host.split(':')[0], Number(host.split(':')[1]),
    uid ? {mockUserToken:{sub:uid}} : {});
  clients.push(db);
  return db;
}
async function test() {
  const staff = client('staff'), dj = client('dj'), visitor = client();
  const seed = await fetch('http://' + host + '/v1/projects/demo-mashup/databases/(default)/documents/users/staff', {
    method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
    body:JSON.stringify({fields:{role:{stringValue:'partner'}}})
  });
  assert.ok(seed.ok);
  await setDoc(doc(dj,'users/dj'),{role:'dj'});
  const denied = {code:'permission-denied'};
  await assert.rejects(setDoc(doc(dj,'users/dj'),{role:'admin'}),denied);
  const path = 'showcase_djs/sample';
  const profile = {slug:'sample',nome:'Sample',estilos:['Pop'],fotoUrl:'',instagramHandle:'',presskitUrl:'',resumoBooking:'Resumo',bioLonga:'Bio'};
  await assert.rejects(setDoc(doc(dj,path),profile),denied);
  await setDoc(doc(staff,path),profile);
  await setDoc(doc(staff,path),{...profile,nome:'Editado'});
  assert.equal((await getDoc(doc(visitor,path))).data().nome,'Editado');
  await assert.rejects(setDoc(doc(visitor,path),{archived:true}),denied);
  await setDoc(doc(staff,path),{archived:true});
  assert.deepEqual((await getDoc(doc(visitor,path))).data(),{archived:true});
  console.log('DJ tests passed');
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>Promise.all(clients.map(db=>terminate(db))));
