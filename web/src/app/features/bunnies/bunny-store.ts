import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Firestore,
  Timestamp,
  addDoc,
  collection,
  collectionData,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from '@angular/fire/firestore';
import { Storage, getDownloadURL, ref, uploadBytes } from '@angular/fire/storage';
import { map } from 'rxjs';

export interface BunnyRecord {
  id: string;
  name: string;
  ageMonths: number;
  notes: string;
  photoUrl: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

type BunnyDraft = Pick<BunnyRecord, 'name' | 'ageMonths' | 'notes'>;

@Injectable({
  providedIn: 'root',
})
export class BunnyStore {
  private readonly firestore = inject(Firestore);
  private readonly storage = inject(Storage);
  private readonly bunniesCollection = collection(this.firestore, 'bunnies');

  readonly bunnies = toSignal(
    collectionData(this.bunniesCollection, { idField: 'id' }).pipe(
      map((records) =>
        [...(records as BunnyRecord[])].sort((a: BunnyRecord, b: BunnyRecord) =>
          a.name.localeCompare(b.name),
        ),
      ),
    ),
    { initialValue: [] },
  );
  readonly bunnyCount = computed(() => this.bunnies().length);

  async add(input: BunnyDraft, photo?: File | null): Promise<string> {
    const docRef = await addDoc(this.bunniesCollection, {
      ...input,
      photoUrl: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (photo) {
      const photoUrl = await this.uploadPhoto(docRef.id, photo);
      await updateDoc(docRef, { photoUrl, updatedAt: serverTimestamp() });
    }
    return docRef.id;
  }

  async update(id: string, input: BunnyDraft, photo?: File | null): Promise<void> {
    const patch: Record<string, unknown> = {
      ...input,
      updatedAt: serverTimestamp(),
    };
    if (photo) {
      patch['photoUrl'] = await this.uploadPhoto(id, photo);
    }
    await updateDoc(doc(this.firestore, 'bunnies', id), patch);
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'bunnies', id));
  }

  private async uploadPhoto(bunnyId: string, file: File): Promise<string> {
    const extension = fileExtension(file.name) ?? 'jpg';
    const storageRef = ref(this.storage, `bunnies/${bunnyId}/photo.${extension}`);
    await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
    return getDownloadURL(storageRef);
  }
}

function fileExtension(name: string): string | null {
  const match = /\.([a-zA-Z0-9]+)$/.exec(name);
  return match ? match[1].toLowerCase() : null;
}
