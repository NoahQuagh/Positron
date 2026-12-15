<script setup lang="ts">
import '@shared/style/login.css'
import '@shared/style/project/paletteStyle.css'
import '@shared/style/project/tools/logo.css'

import { Blobatar } from '@blobatar/vue'
import { useGaze } from '@blobatar/vue/gaze'
import {
  sleepy,
  idle,
  happy,
  thinking,
  scared,
} from 'blobatar/expression'
import 'blobatar/motion.css'
import 'blobatar/gaze.css'

const blobRef = ref()
const isPasswordFocused = ref(false)

const { lookAt } = useGaze(blobRef, { travel: 3, target: 'pointer' })

const blobExpression = computed(() => {
  if (loginError.value || registerError.value) return scared
  if (loginSubmitting.value || registerSubmitting.value) return thinking
  if (isPasswordFocused.value) return sleepy
  if (email.value.includes('@') || regEmail.value.includes('@')) return idle
  return idle
})

watch(isPasswordFocused, (focused) => {
  lookAt(focused ? 'rest' : 'pointer')
})

import { useAuthStore } from '@/store/auth.ts'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

type AuthMode = 'login' | 'register'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { availableWays, oidcVendorName, isAuthenticated, waysError } = storeToRefs(authStore)

const activeMode = ref<AuthMode>(
  route.name === 'register' || route.query.mode === 'register' ? 'register' : 'login',
)

// Formulaire de connexion
const remembered = authStore.getRememberedEmail()
const email = ref(remembered)
const password = ref('')
const rememberMe = ref(true)
const showLoginPassword = ref(false)
const loginSubmitting = ref(false)
const loginError = ref('')

// Formulaire d'inscription
const regFirstName = ref('')
const regLastName = ref('')
const regEmail = ref('')
const regPassword = ref('')
const regPasswordConfirm = ref('')
const acceptTerms = ref(false)
const showRegPassword = ref(false)
const showRegPasswordConfirm = ref(false)
const registerSubmitting = ref(false)
const registerError = ref('')

const getRedirectParam = (): string | null => {
  const raw = route.query.redirect
  return typeof raw === 'string' && raw.startsWith('/') ? raw : null
}

const redirectAfterSuccess = async () => {
  const redirectUrl = authStore.consumePostLoginRedirect()
  if (redirectUrl) {
    window.location.href = redirectUrl
  } else {
    await router.push('/profile')
  }
}

const extractApiError = (err: unknown, fallback: string): string => {
  const axiosErr = err as {
    response?: {
      data?: {
        message?: string
        errors?: Record<string, string[]>
      }
    }
    message?: string
  }

  const fieldErrors = axiosErr.response?.data?.errors
  if (fieldErrors && typeof fieldErrors === 'object') {
    for (const messages of Object.values(fieldErrors)) {
      const firstMsg = messages?.[0]
      if (firstMsg) {
        return firstMsg
      }
    }
  }

  return axiosErr.response?.data?.message || axiosErr.message || fallback
}

const passwordStrength = computed(() => {
  const val = regPassword.value
  if (!val) {
    return { width: '0%', cls: '', label: '' }
  }

  let score = 0
  if (val.length >= 8) score++
  if (/[A-Z]/.test(val)) score++
  if (/[0-9]/.test(val)) score++
  if (/[^A-Za-z0-9]/.test(val)) score++

  const levels = [
    { width: '15%', cls: 'str--1', label: 'Trop court (8 caractères min.)' },
    { width: '25%', cls: 'str--1', label: 'Faible' },
    { width: '50%', cls: 'str--2', label: 'Correct' },
    { width: '75%', cls: 'str--3', label: 'Bon' },
    { width: '100%', cls: 'str--4', label: 'Excellent' },
  ] as const

  return levels[score] ?? levels[0]
})

const switchMode = (target: AuthMode) => {
  loginError.value = ''
  registerError.value = ''
  activeMode.value = target
}

watch(
  () => route.name,
  (newName) => {
    if (newName === 'register') {
      activeMode.value = 'register'
    } else if (newName === 'auth' && route.query.mode !== 'register') {
      activeMode.value = 'login'
    }
  },
)

onMounted(async () => {
  authStore.initSync()
  const redirectParam = getRedirectParam()
  if (redirectParam) {
    authStore.savePostLoginRedirect(redirectParam)
  }

  await Promise.all([authStore.fetchAvailableWays(), authStore.getCurrentUser()])

  if (
    activeMode.value === 'register' &&
    availableWays.value &&
    !availableWays.value.availableWays.registration
  ) {
    activeMode.value = 'login'
  }

  if (isAuthenticated.value) {
    await redirectAfterSuccess()
  }
})

const handleClassicLogin = async () => {
  loginError.value = ''
  loginSubmitting.value = true
  try {
    await authStore.loginClassic(email.value, password.value, rememberMe.value)
    await redirectAfterSuccess()
  } catch (err: unknown) {
    loginError.value = extractApiError(err, 'Identifiants incorrects ou erreur serveur.')
  } finally {
    loginSubmitting.value = false
  }
}

const handleRegister = async () => {
  registerError.value = ''

  if (!regFirstName.value.trim() || !regLastName.value.trim()) {
    registerError.value = 'Le prénom et le nom sont obligatoires.'
    return
  }

  if (regPassword.value.length < 8) {
    registerError.value = 'Le mot de passe doit contenir au moins 8 caractères.'
    return
  }

  if (regPassword.value !== regPasswordConfirm.value) {
    registerError.value = 'Les mots de passe ne correspondent pas.'
    return
  }

  if (!acceptTerms.value) {
    registerError.value = 'Vous devez accepter les CGU pour créer un compte.'
    return
  }

  registerSubmitting.value = true
  try {
    await authStore.registerClassic({
      firstName: regFirstName.value.trim(),
      lastName: regLastName.value.trim(),
      email: regEmail.value.trim(),
      password: regPassword.value,
      password_confirmation: regPasswordConfirm.value,
      acceptTerms: acceptTerms.value,
    })
    await redirectAfterSuccess()
  } catch (err: unknown) {
    registerError.value = extractApiError(err, 'Impossible de créer le compte.')
  } finally {
    registerSubmitting.value = false
  }
}

const handleOidcLogin = () => {
  authStore.processOauth2Auth(getRedirectParam())
}

const cdnBaseUrl = (import.meta.env.VITE_CDN_URL ?? '/cdn').replace(/\/$/, '')

const getCdnUrl = (path: string) => `${cdnBaseUrl}/${path.replace(/^\//, '')}`
</script>

<template>
  <div id="loginMain">
    <div class="back-button"></div>

    <main class="auth-page">
      <aside class="auth-side">
        <div class="auth-side-inner">
          <div class="logo-complete">
            <div class="line">
              <div class="demo-item">
                <img
                  src="/brand.png"
                  alt="Logo Mobius"
                  style="width: 130px; height: 130px; object-fit: contain;"
                />
              </div>
              <div class="auth-side-copy">
                <h2 class="titrePositronApps">Mobius<span>Apps</span></h2>
                <p class="signature">v1.0.0 - bêta</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <section class="auth-panel auth-panel--scrollable">
        <div class="auth-stage" id="authStage" :data-active="activeMode">
          <!-- CONNEXION -->
          <div
            v-if="activeMode === 'login'"
            class="auth-form-wrap"
            id="fLogin"
            data-form="login"
          >
            <div class="auth-form-head">
              <div class="logo-placeholder">
                <Blobatar
                  ref="blobRef"
                  name="honax.fr"
                  :expression="blobExpression"
                  animate="always"
                  style="width: 220px; height: 220px;"
                />
              </div>
              <div class="titleForm">
                <p class="auth-eyebrow">Connexion</p>
                <h1>Bon retour parmi nous</h1>
              </div>
            </div>

            <div v-if="waysError" class="auth-alert auth-alert--error">
              <i class="ti ti-alert-circle" aria-hidden="true"></i>
              {{ waysError }}
            </div>

            <div v-if="loginError" class="auth-alert auth-alert--error">
              <i class="ti ti-alert-circle" aria-hidden="true"></i>
              {{ loginError }}
            </div>

            <form
              class="auth-form"
              v-if="availableWays?.availableWays.classicLogin ?? false"
              @submit.prevent="handleClassicLogin"
            >
              <div class="auth-field">
                <label for="login-email">E-mail</label>
                <div class="auth-input-wrap">
                  <i class="ti ti-mail" aria-hidden="true"></i>
                  <input
                    v-model="email"
                    type="email"
                    id="login-email"
                    name="email"
                    placeholder="together@example.com"
                    autocomplete="email"
                    required
                  />
                </div>
              </div>

              <div class="auth-field">
                <div class="auth-field-head">
                  <label for="login-mdp">Mot de passe</label>
                </div>
                <div class="auth-input-wrap">
                  <i class="ti ti-lock" aria-hidden="true"></i>
                  <input
                    v-model="password"
                    :type="showLoginPassword ? 'text' : 'password'"
                    id="login-mdp"
                    name="mot_de_passe"
                    placeholder="••••••••"
                    autocomplete="current-password"
                    required
                    @focus="isPasswordFocused = true"
                    @blur="isPasswordFocused = false"
                  />
                  <button
                    type="button"
                    class="auth-eye"
                    aria-label="Afficher le mot de passe"
                    @click="showLoginPassword = !showLoginPassword"
                  >
                    <i :class="showLoginPassword ? 'ti ti-eye-off' : 'ti ti-eye'"></i>
                  </button>
                </div>
              </div>

              <label class="auth-checkbox">
                <input v-model="rememberMe" type="checkbox" name="souvenir" />
                <span class="check-box"></span>
                Se souvenir de moi
              </label>

              <button type="submit" class="auth-btn-submit" :disabled="loginSubmitting">
                <span>{{ loginSubmitting ? 'Connexion...' : 'Se connecter' }}</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </form>

            <div
              v-if="
                (availableWays?.availableWays.classicLogin ?? false) &&
                (availableWays?.availableWays.oidc ?? false)
              "
              class="auth-divider"
            >
              <span>ou</span>
            </div>

            <div v-if="availableWays?.availableWays.oidc ?? false" style="width: 100%">
              <button
                type="button"
                class="auth-btn-submit auth-btn-oidc"
                @click="handleOidcLogin"
              >
                <span>Se connecter avec {{ oidcVendorName || 'SSO' }}</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </div>

            <div
              class="auth-switch-row"
              v-if="availableWays?.availableWays.registration ?? false"
            >
              <span>Pas encore de compte ?</span>
              <button type="button" class="auth-switch-btn" @click="switchMode('register')">
                Créer un compte
                <i class="ti ti-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>

          <!-- INSCRIPTION -->
          <div
            v-else
            class="auth-form-wrap"
            id="fRegister"
            data-form="register"
          >
            <div class="auth-form-head" style="margin-bottom: 1rem">
              <div class="titleForm" style="margin-left: 0; padding-top: 0">
                <p class="auth-eyebrow">Inscription</p>
                <h1>Rejoindre Positron</h1>
              </div>
            </div>

            <div v-if="registerError" class="auth-alert auth-alert--error">
              <i class="ti ti-alert-circle" aria-hidden="true"></i>
              {{ registerError }}
            </div>

            <form class="auth-form" @submit.prevent="handleRegister">
              <div class="auth-row-2">
                <div class="auth-field">
                  <label for="reg-prenom">Prénom</label>
                  <div class="auth-input-wrap">
                    <i class="ti ti-user" aria-hidden="true"></i>
                    <input
                      v-model="regFirstName"
                      type="text"
                      id="reg-prenom"
                      name="prenom"
                      placeholder="Jean"
                      autocomplete="given-name"
                      required
                    />
                  </div>
                </div>

                <div class="auth-field">
                  <label for="reg-nom">Nom</label>
                  <div class="auth-input-wrap">
                    <input
                      v-model="regLastName"
                      type="text"
                      id="reg-nom"
                      name="nom"
                      placeholder="Dupont"
                      autocomplete="family-name"
                      required
                    />
                  </div>
                </div>
              </div>

              <div class="auth-field">
                <label for="reg-email">E-mail</label>
                <div class="auth-input-wrap">
                  <i class="ti ti-mail" aria-hidden="true"></i>
                  <input
                    v-model="regEmail"
                    type="email"
                    id="reg-email"
                    name="email"
                    placeholder="nom@exemple.com"
                    autocomplete="email"
                    required
                  />
                </div>
              </div>

              <div class="auth-field">
                <label for="reg-mdp">Mot de passe</label>
                <div class="auth-input-wrap">
                  <i class="ti ti-lock" aria-hidden="true"></i>
                  <input
                    v-model="regPassword"
                    :type="showRegPassword ? 'text' : 'password'"
                    id="reg-mdp"
                    name="mot_de_passe"
                    placeholder="8 caractères minimum"
                    autocomplete="new-password"
                    minlength="8"
                    required
                  />
                  <button
                    type="button"
                    class="auth-eye"
                    aria-label="Afficher le mot de passe"
                    @click="showRegPassword = !showRegPassword"
                  >
                    <i :class="showRegPassword ? 'ti ti-eye-off' : 'ti ti-eye'"></i>
                  </button>
                </div>
                <div class="str-track">
                  <div
                    class="str-bar"
                    :class="passwordStrength.cls"
                    :style="{ width: passwordStrength.width }"
                  ></div>
                </div>
                <span class="str-label" :class="passwordStrength.cls">
                  {{ passwordStrength.label }}
                </span>
              </div>

              <div class="auth-field">
                <label for="reg-mdp2">Confirmer le mot de passe</label>
                <div class="auth-input-wrap">
                  <i class="ti ti-lock-check" aria-hidden="true"></i>
                  <input
                    v-model="regPasswordConfirm"
                    :type="showRegPasswordConfirm ? 'text' : 'password'"
                    id="reg-mdp2"
                    name="mot_de_passe_confirm"
                    placeholder="••••••••"
                    autocomplete="new-password"
                    minlength="8"
                    required
                  />
                  <button
                    type="button"
                    class="auth-eye"
                    aria-label="Afficher la confirmation"
                    @click="showRegPasswordConfirm = !showRegPasswordConfirm"
                  >
                    <i :class="showRegPasswordConfirm ? 'ti ti-eye-off' : 'ti ti-eye'"></i>
                  </button>
                </div>
              </div>

              <label class="auth-checkbox">
                <input v-model="acceptTerms" type="checkbox" name="cgu" required />
                <span class="check-box"></span>
                <span>J'accepte les CGU</span>
              </label>

              <button type="submit" class="auth-btn-submit" :disabled="registerSubmitting">
                <span>{{
                  registerSubmitting ? 'Création du compte...' : 'Créer mon compte'
                }}</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </form>

            <div class="auth-switch-row">
              <span>Déjà inscrit ?</span>
              <button type="button" class="auth-switch-btn" @click="switchMode('login')">
                Se connecter
                <i class="ti ti-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.auth-panel--scrollable {
  overflow-y: auto;
}

.logo-placeholder {
  width: 140px;
  height: 140px;
  margin: 0 auto 20px auto;
  background: transparent;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.logo-placeholder p {
  color: white;
}

.auth-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 14px 0 10px;
  color: var(--color-second-tertiary);
  font-family: var(--font-text);
  font-size: var(--text-xs);
}

.auth-divider::before,
.auth-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--color-main-quaternary);
}

.auth-btn-oidc {
  background: var(--color-main-tertiary);
  border: 1px solid var(--color-main-quaternary);
}

.auth-btn-oidc:hover {
  background: var(--box-icon-color-hover);
  border-color: var(--accent);
}
</style>
