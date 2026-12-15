<script setup lang="ts">
import '@shared/style/login.css'
import '@shared/style/project/paletteStyle.css'
import '@shared/style/project/tools/logo.css'
import { useAuthStore } from '@/store/auth.ts'
import { storeToRefs } from 'pinia'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const authStore = useAuthStore()
const { user } = storeToRefs(authStore)
const refreshing = ref(false)

onMounted(async () => {
  const current = await authStore.getCurrentUser()
  if (!current) {
    await router.replace('/')
  }
})

const handleRefresh = async () => {
  refreshing.value = true
  try {
    const refreshed = await authStore.refresh()
    if (!refreshed) {
      await router.replace('/')
    }
  } finally {
    refreshing.value = false
  }
}

const handleStudio = () => {
  location.href = '/studio'
}

const handleTogether = () => {
  location.href = '/project'
}

const handleLogout = async () => {
  await authStore.logout()
  await router.replace('/')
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
            </div>

            <div style="width: 100%; display: flex; flex-direction: column; gap: 10px">
              <button
                type="button"
                class="auth-btn-submit"
                :disabled="refreshing"
                @click="handleRefresh"
              >
                <span>{{ refreshing ? 'Rafraîchissement...' : 'Rafraîchir l\'utilisateur' }}</span>
                <i class="ti ti-refresh" aria-hidden="true"></i>
              </button>

              <button type="button" class="auth-btn-submit" @click="handleLogout">
                <span>Se déconnecter</span>
                <i class="ti ti-logout" aria-hidden="true"></i>
              </button>

              <button type="button" class="auth-btn-submit" @click="handleStudio()">
                <span>Accéder au Studio</span>
                <i class="ti ti-server" aria-hidden="true"></i>
              </button>

              <button type="button" class="auth-btn-submit" @click="handleTogether()">
                <span>Accéder à Together</span>
                <i class="ti ti-server" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
