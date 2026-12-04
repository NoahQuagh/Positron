
<script setup>
import '@shared/style/login.css'
import '@shared/style/project/paletteStyle.css'
import '@shared/style/project/tools/logo.css'
import {usersService} from "@/api/auth.ts";
import {useAuthStore} from "@/store/auth.ts";

const authStore = useAuthStore()
</script>

<template>
  <div id="loginMain">
    <div class="back-button">
    </div>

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
              <div style="width: 140px; height: 140px; margin: 0 auto 20px auto;">
                <!-- Emplacement de l'avatar (Blobatar) -->
              </div>
              <div class="titleForm">
                <p class="auth-eyebrow">Connexion</p>
                <h1>Bon retour parmi nous</h1>
              </div>
            </div>

            <form class="auth-form">
              <div class="auth-field">
                <label for="login-email">E-mail</label>
                <div class="auth-input-wrap">
                  <i class="ti ti-mail" aria-hidden="true"></i>
                  <input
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
                  <a href="reset.php" class="auth-link-xs">
                    Oublié ?
                  </a>
                </div>
                <div class="auth-input-wrap">
                  <i class="ti ti-lock" aria-hidden="true"></i>
                  <input
                    type="password"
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
                  >
                    <i class="ti ti-eye"></i>
                  </button>
                </div>
              </div>

              <label class="auth-checkbox">
                <input type="checkbox" name="souvenir"/>
                <span class="check-box"></span>
                Se souvenir de moi
              </label>

              <button type="submit" class="auth-btn-submit">
                <span>Se connecter</span>
                <i class="ti ti-arrow-right" aria-hidden="true"></i>
              </button>
            </form>

            <div class="auth-switch-row">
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
