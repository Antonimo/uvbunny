import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  limit,
  orderBy,
  query,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import type { Command } from '@uvbunny/domain';

@Injectable({ providedIn: 'root' })
export class CommandStore {
  private readonly firestore = inject(Firestore);

  commandsFor(bunnyId: string, take = 50): Observable<Command[]> {
    const ref = collection(this.firestore, 'bunnies', bunnyId, 'commands');
    return collectionData(query(ref, orderBy('createdAt', 'desc'), limit(take)), {
      idField: 'id',
    }) as unknown as Observable<Command[]>;
  }
}
