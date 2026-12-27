/**
 * Matriz de verificación de reglas de seguridad Firestore — Pulso
 * Ejecutar con @firebase/rules-unit-testing cuando el emulador de Firestore esté disponible.
 * Verifica los 12 payloads adversariales ("Dirty Dozen") descritos en security_spec.md.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Spoof de ownerId al crear un item ajeno',
    path: 'items/item_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      title: 'Registro ajeno',
      content: 'Intento de suplantación',
      category: 'nota',
      priority: 'media',
      status: 'pendiente',
      pinned: false,
      ownerId: 'userB',
      tags: [],
    },
  },
  {
    id: 'DD-02',
    description: 'Shadow field isAdmin en perfil de usuario',
    path: 'users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      theme: 'light',
      isAdmin: true,
    },
  },
  {
    id: 'DD-03',
    description: 'Lectura de PII ajena (/users/userB)',
    path: 'users/userB',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
  },
  {
    id: 'DD-04',
    description: 'Creación de publicación sin email_verified',
    path: 'channelPosts/post_unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userUnverified', email: 'u@example.com', email_verified: false },
    payload: {
      title: 'Spam',
      body: 'No verificado',
      topic: 'debate',
      visibility: 'workspace',
      authorId: 'userUnverified',
      authorName: 'Unverified',
    },
  },
  {
    id: 'DD-05',
    description: 'ID poisoning con longitud excesiva',
    path: `items/${'a'.repeat(160)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
  },
  {
    id: 'DD-06',
    description: 'Timestamp manipulado diferente a request.time',
    path: 'items/item_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      title: 'Tiempo falso',
      content: 'createdAt alterado',
      category: 'nota',
      priority: 'baja',
      status: 'pendiente',
      pinned: false,
      ownerId: 'userA',
      tags: [],
      createdAt: '1999-01-01T00:00:00Z',
    },
  },
  {
    id: 'DD-07',
    description: 'Mutación de authorId en channelPost',
    path: 'channelPosts/post_a',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { authorId: 'userB' },
  },
  {
    id: 'DD-08',
    description: 'Value poisoning en title (demasiado largo)',
    path: 'items/item_a',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { title: 'x'.repeat(250) },
  },
  {
    id: 'DD-09',
    description: 'Abuso de lista tags (> 5 elementos)',
    path: 'items/item_tags',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      title: 'Muchas etiquetas',
      content: 'Exceso',
      category: 'idea',
      priority: 'alta',
      status: 'pendiente',
      pinned: false,
      ownerId: 'userA',
      tags: ['1', '2', '3', '4', '5', '6'],
    },
  },
  {
    id: 'DD-10',
    description: 'Listado de channelPosts sin filtro visibility',
    path: 'channelPosts',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
  },
  {
    id: 'DD-11',
    description: 'Respuesta huérfana en post inexistente',
    path: 'channelPosts/no_existe/replies/r1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      postId: 'no_existe',
      authorId: 'userA',
      authorName: 'User A',
      body: 'Huérfana',
    },
  },
  {
    id: 'DD-12',
    description: 'Eliminación cruzada de recurso ajeno',
    path: 'items/item_de_b',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
  },
];
