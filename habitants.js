const Habitants = (() => {
  function transaction(mode, action) {
    return new Promise((resolve,reject) => {
      const ouverture = indexedDB.open('place-badge',1);
      ouverture.onupgradeneeded = () => ouverture.result.createObjectStore('habitants',{keyPath:'id',autoIncrement:true});
      ouverture.onerror = () => reject(ouverture.error);
      ouverture.onsuccess = () => {
        const db = ouverture.result, tx = db.transaction('habitants',mode);
        const requete = action(tx.objectStore('habitants'));
        tx.oncomplete = () => resolve(requete.result);
        tx.onabort = () => reject(tx.error);
        db.close();
      };
    });
  }
  return { lire:()=>transaction('readonly',s=>s.getAll()), ajouter:p=>transaction('readwrite',s=>s.add(p)) };
})();
