// firebase emulators:exec --project demo-mashup --only firestore,storage "node test-djs.cjs"
const assert = require('node:assert/strict');
const {initializeApp} = require('firebase/app');
const {getFirestore,connectFirestoreEmulator,doc,setDoc,getDoc,terminate,updateDoc,serverTimestamp,arrayUnion,runTransaction} = require('firebase/firestore');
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
  await setDoc(doc(dj,'users/dj'),{
    role:'dj', displayName:'DJ Teste', professionalType:'DJ',
    dj_percentual:0.7,rental_percentual:0.2,pode_locar:false
  });
  const denied = {code:'permission-denied'};
  await assert.rejects(setDoc(doc(dj,'users/dj'),{role:'admin'}),denied);
  const path = 'showcase_djs/sample';
  const profile = {slug:'sample',nome:'Sample',estilos:['Pop'],fotoUrl:'',instagramHandle:'',presskitUrl:'',resumoBooking:'Resumo',bioLonga:'Bio'};
  await assert.rejects(setDoc(doc(dj,path),profile),denied);
  await setDoc(doc(staff,path),profile);
  await setDoc(doc(staff,path),{...profile,nome:'Editado'});
  assert.equal((await getDoc(doc(visitor,path))).data().nome,'Editado');
  await assert.rejects(setDoc(doc(visitor,path),{archived:true}),denied);
  await updateDoc(doc(staff,path),{archived:true});
  const archived=(await getDoc(doc(visitor,path))).data();
  assert.equal(archived.archived,true);
  assert.equal(archived.nome,'Editado');
  const packages = 'experience_packages/social';
  await setDoc(doc(staff,packages),{title:'Social'});
  assert.equal((await getDoc(doc(visitor,packages))).data().title,'Social');
  await assert.rejects(setDoc(doc(dj,packages),{title:'Outro'}),denied);
  const other = client('other');
  await setDoc(doc(staff,'users/other'),{role:'dj'});
  const event = doc(dj,'events/open');
  const initial = {
    dj_id:'dj', dj_nome:'DJ Teste', nome_evento:'Teste',local:'Local',
    data_evento:new Date(),contratante_nome:'Cliente',created_at:serverTimestamp(),
    updated_at:serverTimestamp(),tipo_servico:'servico_dj',valor_total:1200,
    valor_sinal:0,conta_que_recebeu:'agencia',status_pagamento:'pendente',dj_costs:0,costs_list:[]
  };
  await setDoc(event,initial);
  const payment = {status_pagamento:'pago',conta_que_recebeu:'dj',updated_at:serverTimestamp()};
  await runTransaction(dj,async tx=>{
    assert.equal((await tx.get(event)).data().dj_id,'dj');
    tx.update(event,payment);
  });
  const paid = (await getDoc(doc(staff,event.path))).data();
  assert.equal(paid.status_pagamento,'pago');
  assert.equal(paid.conta_que_recebeu,'dj');
  assert.equal(paid.valor_total,1200);
  await updateDoc(event,{conta_que_recebeu:'agencia',updated_at:serverTimestamp()});
  await updateDoc(event,{status_pagamento:'parcial',updated_at:serverTimestamp()});
  await updateDoc(event,{local:'Novo local',updated_at:serverTimestamp()});
  for(const extra of [{valor_total:1},{valor_sinal:1},{dj_id:'other'},{settlementId:'abc'},
    {conta_que_recebeu:'invalid'},{status_pagamento:'cancelado'},{status_pagamento:'invalid'},
    {dj_costs:42},{updated_at:new Date(0)}]){
    await assert.rejects(updateDoc(event,{...payment,...extra}),denied);
  }
  await assert.rejects(getDoc(doc(other,event.path)),denied);
  await assert.rejects(updateDoc(doc(other,event.path),payment),denied);
  await assert.rejects(updateDoc(doc(visitor,event.path),payment),denied);
  await setDoc(doc(staff,'events/cancelled'),{...initial,status_pagamento:'cancelado'});
  await assert.rejects(updateDoc(doc(dj,'events/cancelled'),payment),denied);
  console.log('DJ, equipment and payment tests passed');

  const {getStorage,connectStorageEmulator,ref,uploadBytes,getBytes}=require('firebase/storage');
  const storageHost=process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  assert.match(storageHost || '', /^(localhost|127[.]0[.]0[.]1):[0-9]+$/);
  function bucket(db,uid){
    const service=getStorage(db.app,'gs://demo-mashup.appspot.com');
    connectStorageEmulator(service,storageHost.split(':')[0],Number(storageHost.split(':')[1]),
      uid ? {mockUserToken:{sub:uid}} : {});
    return service;
  }
  const mine=bucket(dj,'dj'), theirs=bucket(other,'other'), team=bucket(staff,'staff'), anon=bucket(visitor);
  const id=crypto.randomUUID();
  const proof={id,name:'receipt.pdf',url:'',type:'dj_receipt',uploadedAt:new Date(),
    storagePath:'events/open/payment_proofs/dj/'+id};
  const file=ref(mine,proof.storagePath);
  const bytes=new Uint8Array([37,80,68,70]);
  const upload=(target,contentType='application/pdf')=>uploadBytes(target,bytes,{contentType});
  const forbidden={code:'storage/unauthorized'};
  await upload(file);
  await assert.rejects(upload(file),forbidden);
  await assert.rejects(upload(ref(theirs,'events/open/payment_proofs/other/'+crypto.randomUUID())),forbidden);
  await assert.rejects(upload(ref(mine,'events/open/payment_proofs/dj/'+crypto.randomUUID()),'text/plain'),forbidden);
  await getBytes(ref(team,proof.storagePath));
  await getBytes(file);
  await assert.rejects(getBytes(ref(theirs,proof.storagePath)),forbidden);
  await assert.rejects(getBytes(ref(anon,proof.storagePath)),forbidden);
  const addProof=p=>updateDoc(event,{payment_proofs:arrayUnion(p),updated_at:serverTimestamp()});
  await addProof(proof);
  await assert.rejects(addProof({...proof,url:'https://example.test'}),denied);
  await assert.rejects(updateDoc(event,{payment_proofs:[],updated_at:serverTimestamp()}),denied);
  await updateDoc(doc(staff,event.path),{settlementId:'closed'});
  await assert.rejects(updateDoc(event,payment),denied);
  await assert.rejects(upload(ref(mine,'events/open/payment_proofs/dj/'+crypto.randomUUID())),forbidden);
  await updateDoc(doc(staff,event.path),payment);
  for(const folder of ['packages/social','djs/sample']){
    const key='showcase/'+folder+'/example.png';
    await upload(ref(team,key),'image/png');
    await getBytes(ref(anon,key));
    await assert.rejects(upload(ref(anon,key),'image/png'),forbidden);
  }
  console.log('Proof, settlement and showcase storage tests passed');
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>Promise.all(clients.map(db=>terminate(db))));
