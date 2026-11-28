# 1. Cloner le dépôt privé
git clone https://github.com/NoahQuagh/together-backend.git
cd together-backend

# 2. Réinstaller les dépendances PHP
composer install

# 3. Créer le fichier .env pour le 2e appareil
copy .env.example .env

# 4. Générer la clé d'application Laravel
php artisan key:generate
