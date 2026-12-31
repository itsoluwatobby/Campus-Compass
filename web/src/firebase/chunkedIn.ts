import {
  type CollectionReference,
  type DocumentData,
  type FieldPath,
  type Query,
  type QueryDocumentSnapshot,
  getDocs,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore'

const FIRESTORE_IN_LIMIT = 10

function chunk<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < values.length; i += size) {
    chunks.push(values.slice(i, i + size))
  }
  return chunks
}

function mergeById(groups: QueryDocumentSnapshot<DocumentData>[][]): QueryDocumentSnapshot<DocumentData>[] {
  const seen = new Map<string, QueryDocumentSnapshot<DocumentData>>()
  for (const docs of groups) {
    for (const docSnap of docs) seen.set(docSnap.id, docSnap)
  }
  return Array.from(seen.values())
}

/**
 * Firestore's `in` operator accepts at most 10 values — a coordinator assigned to an 11th branch
 * would otherwise just silently vanish from dashboard listings with no error. Splits `values`
 * into chunks of 10, runs one query per chunk, and merges the results by doc ID.
 */
export async function getDocsInChunks(
  ref: CollectionReference<DocumentData> | Query<DocumentData>,
  field: string | FieldPath,
  values: string[],
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const snaps = await Promise.all(
    chunk(values, FIRESTORE_IN_LIMIT).map((group) => getDocs(query(ref, where(field, 'in', group)))),
  )
  return mergeById(snaps.map((s) => s.docs))
}

/**
 * `onSnapshot` equivalent of getDocsInChunks(): one listener per 10-value chunk, re-merging and
 * calling `onMerged` whenever any chunk updates. Returns a single unsubscribe for all of them.
 */
export function onSnapshotInChunks(
  ref: CollectionReference<DocumentData> | Query<DocumentData>,
  field: string | FieldPath,
  values: string[],
  onMerged: (docs: QueryDocumentSnapshot<DocumentData>[]) => void,
): () => void {
  const groups = chunk(values, FIRESTORE_IN_LIMIT)
  const latestByGroup = new Map<number, QueryDocumentSnapshot<DocumentData>[]>()

  function emit() {
    onMerged(mergeById(Array.from(latestByGroup.values())))
  }

  const unsubscribers = groups.map((group, i) =>
    onSnapshot(query(ref, where(field, 'in', group)), (snap) => {
      latestByGroup.set(i, snap.docs)
      emit()
    }),
  )

  return () => unsubscribers.forEach((unsub) => unsub())
}
