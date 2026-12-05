<script setup lang="ts">
import '@shared/style/login.css'
import '@shared/style/project/paletteStyle.css'
import '@shared/style/project/tools/logo.css'
import { useAuthStore } from '@/store/auth.ts'
import { storeToRefs } from 'pinia'
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { availableWays, oidcVendorName, isAuthenticated, user } = storeToRefs(authStore)

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const loginError = ref('')

const getRedirectParam = (): string | null => {
  const raw = route.query.redirect
  return typeof raw === 'string' && raw.startsWith('/') ? raw : null
}

onMounted(async () => {
  authStore.initSync()
  const redirectParam = getRedirectParam()
  if (redirectParam) {
    authStore.savePostLoginRedirect(redirectParam)
  }

  await Promise.all([authStore.fetchAvailableWays(), authStore.getCurrentUser()])

  if(isAuthenticated.value) {
    router.push('/profile')
  }
})

const handleClassicLogin = async () => {
  loginError.value = ''
  submitting.value = true
  try {
    await authStore.loginClassic(email.value, password.value)
    const redirectUrl = authStore.consumePostLoginRedirect()
    if (redirectUrl) {
      window.location.href = redirectUrl
    } else {
      await router.push('/profile')
    }
  } catch (err: unknown) {
    const axiosErr = err as { response?: { data?: { message?: string } }; message?: string }
    loginError.value =
      axiosErr.response?.data?.message || axiosErr.message || 'Identifiants incorrects.'
  } finally {
    submitting.value = false
  }
}

const handleOidcLogin = () => {
  authStore.processOauth2Auth(getRedirectParam())
}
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
                <div class="tog-spinner large">
                  <div class="tog-bg"></div>
                  <div class="tog-elements">
                    <div class="tog-top">
                      <div class="tog-bar-long"></div>
                      <div class="tog-bar-short"></div>
                    </div>
                    <div class="tog-bottom">
                      <div class="tog-block"></div>
                      <div class="tog-block"></div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="auth-side-copy">
                <h2>Positron</h2>
                <p class="signature">Slogan</p>
              </div>
            </div>
          </div>

          <ul class="auth-side-features">
            <li>
              <span class="feat-dot feat-dot--blue"></span>
              Fonctionnalité 1
            </li>
            <li>
              <span class="feat-dot feat-dot--green"></span>
              Fonctionnalité 2
            </li>
            <li>
              <span class="feat-dot feat-dot--yellow"></span>
              Fonctionnalité 3
            </li>
          </ul>

          <div class="auth-side-badge">Version</div>
        </div>
      </aside>

      <section class="auth-panel">
        <div class="auth-stage" id="authStage" data-active="login">
          <div class="auth-form-wrap" id="fLogin" data-form="login">
            <div class="auth-form-head">
              <div
                style="
                  width: 140px;
                  height: 140px;
                  margin: 0 auto 20px auto;
                  background: red;
                  border-radius: 20px;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                "
              >
                <p style="color: white">Logo</p>
              </div>
              <div class="titleForm">
                <p class="auth-eyebrow">Connexion</p>
                <h1>Bon retour parmi nous</h1>
              </div>
            </div>

            <div
              v-if="isAuthenticated && user"
              style="
                width: 100%;
                margin-bottom: 16px;
                display: flex;
                flex-direction: column;
                gap: 8px;
              "
            >
              <button type="button" class="auth-btn-submit" @click="router.push('/profile')">
                <span>Continuer en tant que {{ user.firstName }}</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </div>

            <form
              class="auth-form"
              v-if="availableWays?.availableWays.classicLogin || false"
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
                  <a href="reset.php" class="auth-link-xs"> Oublié ? </a>
                </div>
                <div class="auth-input-wrap">
                  <i class="ti ti-lock" aria-hidden="true"></i>
                  <input
                    v-model="password"
                    :type="showPassword ? 'text' : 'password'"
                    id="login-mdp"
                    name="mot_de_passe"
                    placeholder="••••••••"
                    autocomplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    class="auth-eye"
                    aria-label="Afficher le mot de passe"
                    @click="showPassword = !showPassword"
                  >
                    <i :class="showPassword ? 'ti ti-eye-off' : 'ti ti-eye'"></i>
                  </button>
                </div>
              </div>

              <label class="auth-checkbox">
                <input type="checkbox" name="souvenir" />
                <span class="check-box"></span>
                Se souvenir de moi
              </label>

              <button type="submit" class="auth-btn-submit" :disabled="submitting">
                <span>{{ submitting ? 'Connexion...' : 'Se connecter' }}</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>

              <div v-if="loginError" class="auth-alert auth-alert--error">
                <i class="ti ti-alert-circle" aria-hidden="true"></i>
                {{ loginError }}
              </div>
            </form>

            <div v-if="availableWays?.availableWays.oidc || false" style="width: 100%">
              <button type="button" class="auth-btn-submit" @click="handleOidcLogin">
                <span>Se connecter avec {{ oidcVendorName }}</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </div>

            <div
              class="auth-switch-row"
              v-if="availableWays?.availableWays.registration || false"
            >
              <span>Pas encore de compte ?</span>
              <button type="button" class="auth-switch-btn">
                Créer un compte
                <i class="ti ti-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
