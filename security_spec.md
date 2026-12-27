# Especificación de Seguridad — Pulso (Firestore)

## 1. Invariantes de Datos (8 Pilares)

1. **Aislamiento de PII (`/users/{userId}`)**: El documento privado de perfil almacena `email`. Solo el usuario propietario (`request.auth.uid == userId`) puede leer (`get`), crear, actualizar o eliminar su propio perfil. `allow list` está denegado.
2. **Propiedad Estricta (`/items/{itemId}`)**: Cada nota, tarea o idea pertenece a un único `ownerId == request.auth.uid`. Tanto `get` como `list` exigen `resource.data.ownerId == request.auth.uid`. Ningún otro usuario puede leer o modificar registros ajenos.
3. **Consultas Seguras en el Canal Compartido (`/channelPosts/{postId}`)**: Todo post público del espacio debe declarar `visibility == 'workspace'`. Tanto `get` como `list` evalúan `resource.data.visibility == 'workspace'`, exigiendo consultas acotadas desde el cliente. No se almacena `email` ni PII en el canal.
4. **Master Gate en Respuestas (`/channelPosts/{postId}/replies/{replyId}`)**: Una respuesta no puede crearse si el documento padre `/channelPosts/{postId}` no existe o no tiene `visibility == 'workspace'`. Además, `incoming().postId == postId`.
5. **Integridad Temporal e Inmutabilidad**: `createdAt == request.time` en creación e inmutable en actualización; `updatedAt == request.time` en creación y actualización; `ownerId`, `authorId`, `postId`, `uid` y `visibility` son inmutables.
6. **Validación de Esquema y Longitudes**: Todas las cadenas validan tipo y tamaño máximo exacto del blueprint; todos los IDs cumplen `^[a-zA-Z0-9_\\-]+$` y `<= 128`. Las listas (`tags`) están acotadas a `<= 5` elementos y verifican tipo del primer elemento cuando no están vacías.
7. **Usuarios Verificados**: Todas las operaciones de escritura y acceso al canal compartido exigen `request.auth.token.email_verified == true`.
8. **Actualizaciones por Acción**: Cada rama `update` lista explícitamente los campos permitidos con `incoming().diff(existing()).affectedKeys().hasOnly(...)` y siempre ejecuta `isValid[Entity](incoming())`.

## 2. Los "Dirty Dozen" Payloads

1. **Spoof de `ownerId` en `items`**: Crear un item con `ownerId: "otro_usuario"` diferente a `request.auth.uid`. → `PERMISSION_DENIED`.
2. **Shadow Field en `users`**: Crear perfil incluyendo un campo fantasma `isAdmin: true`. → `PERMISSION_DENIED`.
3. **PII Leak en `users`**: Usuario A intenta hacer `get` sobre `/users/usuarioB` o `list` sobre `/users`. → `PERMISSION_DENIED`.
4. **Email no verificado**: Usuario con `email_verified: false` intenta crear un `channelPost`. → `PERMISSION_DENIED`.
5. **ID Poisoning**: Crear un item con ID de 1,500 caracteres o caracteres inválidos (`../hack`). → `PERMISSION_DENIED`.
6. **Timestamp manipulado**: Crear item con `createdAt` en 1999 en lugar de `request.time`. → `PERMISSION_DENIED`.
7. **Mutación de campo inmutable**: Actualizar un `channelPost` cambiando `authorId` o `createdAt`. → `PERMISSION_DENIED`.
8. **Value Poisoning en `update`**: Actualizar `title` de un item con un booleano o cadena de 5,000 caracteres. → `PERMISSION_DENIED`.
9. **Abuso de array `tags`**: Crear item con 12 etiquetas o `tags: [123]`. → `PERMISSION_DENIED`.
10. **Query sin filtro en `channelPosts`**: Intentar listar `/channelPosts` sin `where('visibility', '==', 'workspace')`. → `PERMISSION_DENIED`.
11. **Respuesta huérfana**: Crear `/channelPosts/inexistente/replies/r1` cuyo post padre no existe. → `PERMISSION_DENIED`.
12. **Eliminación cruzada**: Usuario B intenta borrar `/channelPosts/postDeA` o `/items/itemDeA`. → `PERMISSION_DENIED`.
