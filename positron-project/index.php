<?php
require_once __DIR__ . '/config/lang_php.php';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Together</title>
    <link rel="stylesheet" href="../shared/style/project/paletteStyle.css">
    <link rel="stylesheet" href="../shared/style/project/navigation/footer.css">
    <link rel="stylesheet" href="../shared/style/project/acceuil.css">
    <link rel="icon" type="image/png" href="assets/logo/logoheader.png">
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Syne:wght@700;800&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&display=swap"
          rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">
</head>
<body>
<section class="landing-hero">

    <div class="landing-hero-content">

        <div class="landing-badge">
          <?= __tphp('version') ?>
        </div>

        <h1 class="landing-title"><?= __tphp('appName') ?></h1>

        <p class="landing-slogan"><?= __tphp('slogan2') ?>.</p>

        <p class="landing-desc">
          <?= __tphp('appDescription') ?>.
        </p>

        <button class="landing-cta" onclick="window.location.href='auth/login.php'">
          <?= __tphp('start now') ?>
            <i class="ti ti-arrow-right" aria-hidden="true"></i>
        </button>

    </div>

</section>

<div class="landing-icons-wrap">

    <div class="landing-icon-row">
        <div class="landing-icon-track">
            <span class="landing-icon-item"><i class="ti ti-layout-dashboard"></i></span>
            <span class="landing-icon-item"><i class="ti ti-folder"></i></span>
            <span class="landing-icon-item"><i class="ti ti-checklist"></i></span>
            <span class="landing-icon-item"><i class="ti ti-users"></i></span>
            <span class="landing-icon-item"><i class="ti ti-calendar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-bell"></i></span>
            <span class="landing-icon-item"><i class="ti ti-chart-bar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-message"></i></span>
            <span class="landing-icon-item"><i class="ti ti-run"></i></span>
            <span class="landing-icon-item"><i class="ti ti-tag"></i></span>
            <span class="landing-icon-item"><i class="ti ti-layout-dashboard"></i></span>
            <span class="landing-icon-item"><i class="ti ti-folder"></i></span>
            <span class="landing-icon-item"><i class="ti ti-checklist"></i></span>
            <span class="landing-icon-item"><i class="ti ti-users"></i></span>
            <span class="landing-icon-item"><i class="ti ti-calendar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-bell"></i></span>
            <span class="landing-icon-item"><i class="ti ti-chart-bar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-message"></i></span>
            <span class="landing-icon-item"><i class="ti ti-run"></i></span>
            <span class="landing-icon-item"><i class="ti ti-tag"></i></span>
        </div>
    </div>

    <div class="landing-icon-row landing-icon-row--reverse">
        <div class="landing-icon-track landing-icon-track--reverse">
            <span class="landing-icon-item"><i class="ti ti-settings"></i></span>
            <span class="landing-icon-item"><i class="ti ti-lock"></i></span>
            <span class="landing-icon-item"><i class="ti ti-circle-check"></i></span>
            <span class="landing-icon-item"><i class="ti ti-alert-triangle"></i></span>
            <span class="landing-icon-item"><i class="ti ti-activity"></i></span>
            <span class="landing-icon-item"><i class="ti ti-palette"></i></span>
            <span class="landing-icon-item"><i class="ti ti-plug"></i></span>
            <span class="landing-icon-item"><i class="ti ti-flask"></i></span>
            <span class="landing-icon-item"><i class="ti ti-help"></i></span>
            <span class="landing-icon-item"><i class="ti ti-user"></i></span>
            <span class="landing-icon-item"><i class="ti ti-settings"></i></span>
            <span class="landing-icon-item"><i class="ti ti-lock"></i></span>
            <span class="landing-icon-item"><i class="ti ti-circle-check"></i></span>
            <span class="landing-icon-item"><i class="ti ti-alert-triangle"></i></span>
            <span class="landing-icon-item"><i class="ti ti-activity"></i></span>
            <span class="landing-icon-item"><i class="ti ti-palette"></i></span>
            <span class="landing-icon-item"><i class="ti ti-plug"></i></span>
            <span class="landing-icon-item"><i class="ti ti-flask"></i></span>
            <span class="landing-icon-item"><i class="ti ti-help"></i></span>
            <span class="landing-icon-item"><i class="ti ti-user"></i></span>
        </div>
    </div>

    <div class="landing-icon-row">
        <div class="landing-icon-track">
            <span class="landing-icon-item"><i class="ti ti-layout-dashboard"></i></span>
            <span class="landing-icon-item"><i class="ti ti-folder"></i></span>
            <span class="landing-icon-item"><i class="ti ti-checklist"></i></span>
            <span class="landing-icon-item"><i class="ti ti-users"></i></span>
            <span class="landing-icon-item"><i class="ti ti-calendar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-bell"></i></span>
            <span class="landing-icon-item"><i class="ti ti-chart-bar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-message"></i></span>
            <span class="landing-icon-item"><i class="ti ti-run"></i></span>
            <span class="landing-icon-item"><i class="ti ti-tag"></i></span>
            <span class="landing-icon-item"><i class="ti ti-layout-dashboard"></i></span>
            <span class="landing-icon-item"><i class="ti ti-folder"></i></span>
            <span class="landing-icon-item"><i class="ti ti-checklist"></i></span>
            <span class="landing-icon-item"><i class="ti ti-users"></i></span>
            <span class="landing-icon-item"><i class="ti ti-calendar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-bell"></i></span>
            <span class="landing-icon-item"><i class="ti ti-chart-bar"></i></span>
            <span class="landing-icon-item"><i class="ti ti-message"></i></span>
            <span class="landing-icon-item"><i class="ti ti-run"></i></span>
            <span class="landing-icon-item"><i class="ti ti-tag"></i></span>
        </div>
    </div>
</div>
<?php require_once 'includes/footer.php'?>
</body>
</html>

