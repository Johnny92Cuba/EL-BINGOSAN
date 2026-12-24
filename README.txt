EL BINGOSAN JOHNNY92 - INSTRUCCIONES DE INSTALACIÓN

ESTRUCTURA
- index.html: página pública
- admin.html: panel privado
- styles.css, app.js, admin.js
- functions/api/pronosticos.js: API de pronósticos para Cloudflare Pages + D1
- functions/api/resultados.js y functions/api/resultados/[id].js: API independiente de resultados oficiales

REQUISITOS EN CLOUDFLARE PAGES
1. Sube todos los archivos conservando la carpeta functions/api.
2. En Settings > Bindings, añade una vinculación D1:
   Variable name: DB
   D1 database: selecciona tu base de datos.
3. En Settings > Variables and Secrets, crea un secreto:
   Variable name: ADMIN_PASSWORD
   Value: elige una contraseña nueva y exclusiva para administrar la web.
4. Guarda y vuelve a desplegar el proyecto.

IMPORTANTE
- La API crea la tabla pronosticos automáticamente.
- La API de resultados crea la tabla resultados automáticamente en la misma base D1.
- En /admin.html puedes publicar, editar y eliminar resultados de Florida, Georgia y New York. La página pública los muestra en una sección separada de los pronósticos.
- Si ya existe una tabla pronosticos con columnas id, fecha, categoria, numeros, tipo y creado_en, la función intenta añadir la columna estado.
- La página pública muestra solo pronósticos públicos.
- El panel /admin.html permite publicar, editar y eliminar pronósticos públicos y VIP.
- No guardes la contraseña en los archivos del sitio ni la compartas.
- Si la tabla existente tiene una estructura diferente, puede ser necesario adaptar la migración antes de desplegar.

PRUEBA
Abre / para ver la página pública.
Abre /admin.html para iniciar sesión con el valor configurado en ADMIN_PASSWORD.
