import type { User } from 'firebase/auth'
import type { FirebaseProfile } from '~/utils/firebaseAuth'

export function useFirebaseAuth() {
  const user = useState<User | null>('aaroh.firebase.user', () => null)
  const profile = useState<FirebaseProfile | null>('aaroh.firebase.profile', () => null)
  /** False until Firebase has answered the first sign-in check. */
  const ready = useState<boolean>('aaroh.firebase.ready', () => false)
  const { $firebaseAuth } = useNuxtApp()

  return {
    auth: $firebaseAuth ?? null,
    user,
    profile,
    ready,
  }
}
