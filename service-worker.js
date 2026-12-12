const CACHE_NAME = "eclat-de-coco-pos-v123";

const urlsToCache = [

  "./",
  "./index.html",
  "./pos.html",
  "./dashboard.html",
  "./sales.html",
  "./expenses.html",
  "./suppliers.html",
  "./customers.html",
  "./reports.html",
  "./inventory.html",
  "./products.html",

  "./gestion.js",
  "./gestion.css",

  "./script.js?v=61",
  "./style.css?v=61",
  "./manifest.json?v=61",

  "./icon-192.png",
  "./icon-512.png",
  "./coco-bg.jpg"

];

/* ================= INSTALLATION ================= */

self.addEventListener("install", event => {

  event.waitUntil(

    caches.open(CACHE_NAME)

    .then(cache => {

      return cache.addAll(

        urlsToCache.map(url =>

          new Request(url, {
            cache: "reload"
          })

        )

      );

    })

    .then(() => self.skipWaiting())

  );

});

/* ================= ACTIVATION ================= */

self.addEventListener("activate", event => {

  event.waitUntil(

    caches.keys()

    .then(keys => Promise.all(

      keys

      .filter(key =>

        key.startsWith("eclat-de-coco-pos-")

        && key !== CACHE_NAME

      )

      .map(key => caches.delete(key))

    ))

    .then(() => self.clients.claim())

  );

});

/* ================= REQUÊTES ================= */

self.addEventListener("fetch", event => {

  const req = event.request;

  const url = new URL(req.url);

  if(

    req.method !== "GET"

    || url.origin !== self.location.origin

    || !url.href.startsWith(self.registration.scope)

  ){

    return;

  }

  /* ================= PAGES HTML ================= */

  if(req.mode === "navigate"){

    event.respondWith(

      (async () => {

        const cache = await caches.open(CACHE_NAME);

        try{

          const response = await fetch(req);

          if(response.ok){

            try{

              await cache.put(req,response.clone());

            }catch(error){

              console.warn("Cache error",error);

            }

          }

          return response;

        }catch(error){

          const cached = await cache.match(req,{

            ignoreSearch:true

          });

          return cached || new Response(

            "Page indisponible hors connexion.",

            {

              status:503,

              headers:{

                "Content-Type":"text/plain; charset=utf-8"

              }

            }

          );

        }

      })()

    );

    return;

  }

  /* ================= RESSOURCES ================= */

  event.respondWith(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      const cached = await cache.match(req);

      if(cached){

        return cached;

      }

      try{

        const response = await fetch(req);

        if(response.ok){

          try{

            await cache.put(req,response.clone());

          }catch(error){

            console.warn("Cache error",error);

          }

        }

        return response;

      }catch(error){

        return new Response(

          "Ressource indisponible hors connexion.",

          {

            status:503

          }

        );

      }

    })()

  );

});
