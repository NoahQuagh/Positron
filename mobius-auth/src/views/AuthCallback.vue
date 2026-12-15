<script setup lang="ts">
import '@shared/style/login.css'
import '@shared/style/project/paletteStyle.css'
import '@shared/style/project/tools/logo.css'
import { useAuthStore } from '@/store/auth.ts'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const authStore = useAuthStore()

const params = new URLSearchParams(window.location.search)
const code = params.get('code')
const state = params.get('state')

const isErrored = ref(false)
const error = ref('')

onMounted(() => {
  if (!code || !state) {
    error.value = 'Paramètres OIDC manquants (code ou state).'
    isErrored.value = true
    return
  }

  authStore
    .processOidcCallback(code, state)
    .then(() => {
      const redirectUrl = authStore.consumePostLoginRedirect()
      if (redirectUrl) {
        window.location.href = redirectUrl
      } else {
        router.replace('/profile')
      }
    })
    .catch((err: unknown) => {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string }
      const errorBody = axiosErr.response?.data
      error.value = errorBody?.message || axiosErr.message || 'Erreur inconnue'
      isErrored.value = true
    })
})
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
            </div>
            <h1 class="title" v-if="!isErrored">Nous traitons votre requête...</h1>
            <p v-if="isErrored" class="error-text">
              Une erreur est survenue pendant la connexion : {{ error }}
            </p>
            <div v-if="isErrored" style="width: 100%">
              <button type="button" class="auth-btn-submit" @click="router.push('/')">
                <span>Retour à la connexion</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
