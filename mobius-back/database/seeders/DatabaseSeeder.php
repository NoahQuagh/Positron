<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's reference tables.
     */
    public function run(): void
    {
        DB::table('tog_ref_role_user')->insertOrIgnore([
            ['rru_id' => 1, 'rru_label' => 'admin'],
            ['rru_id' => 2, 'rru_label' => 'membre'],
            ['rru_id' => 3, 'rru_label' => 'archiver'],
        ]);

        DB::table('tog_ref_theme')->insertOrIgnore([
            ['rth_id' => 1, 'rth_label' => 'clair'],
            ['rth_id' => 2, 'rth_label' => 'sombre'],
            ['rth_id' => 3, 'rth_label' => 'systeme'],
        ]);

        DB::table('tog_langue')->insertOrIgnore([
            ['lang_id' => 1, 'lang_code' => 'fr', 'lang_label' => 'Français'],
            ['lang_id' => 2, 'lang_code' => 'en', 'lang_label' => 'English'],
        ]);

        DB::table('tog_ref_accent_color')->insertOrIgnore([
            ['rac_id' => 1, 'rac_color' => '#226db8', 'rac_label' => 'Bleu'],
            ['rac_id' => 2, 'rac_color' => '#28b870', 'rac_label' => 'Vert'],
            ['rac_id' => 3, 'rac_color' => '#d4901a', 'rac_label' => 'Ambre'],
            ['rac_id' => 4, 'rac_color' => '#d13627', 'rac_label' => 'Rouge'],
            ['rac_id' => 5, 'rac_color' => '#26b3b3', 'rac_label' => 'Turquoise'],
        ]);

        DB::table('tog_ref_role_projet')->insertOrIgnore([
            ['rrp_id' => 1, 'rrp_label' => 'proprietaire'],
            ['rrp_id' => 2, 'rrp_label' => 'editeur'],
            ['rrp_id' => 3, 'rrp_label' => 'lecteur'],
        ]);

        DB::table('tog_ref_statut_projet')->insertOrIgnore([
            ['rsp_id' => 1, 'rsp_label' => 'actif'],
            ['rsp_id' => 2, 'rsp_label' => 'pause'],
            ['rsp_id' => 3, 'rsp_label' => 'termine'],
            ['rsp_id' => 4, 'rsp_label' => 'archive'],
        ]);

        DB::table('tog_ref_statut_sprint')->insertOrIgnore([
            ['rss_id' => 1, 'rss_label' => 'planifie'],
            ['rss_id' => 2, 'rss_label' => 'actif'],
            ['rss_id' => 3, 'rss_label' => 'termine'],
        ]);

        DB::table('tog_ref_statut_tache')->insertOrIgnore([
            ['rst_id' => 1, 'rst_label' => 'en_attente'],
            ['rst_id' => 2, 'rst_label' => 'en_cours'],
            ['rst_id' => 3, 'rst_label' => 'en_review'],
            ['rst_id' => 4, 'rst_label' => 'termine'],
        ]);

        DB::table('tog_ref_priorite')->insertOrIgnore([
            ['rpr_id' => 1, 'rpr_label' => 'basse'],
            ['rpr_id' => 2, 'rpr_label' => 'normale'],
            ['rpr_id' => 3, 'rpr_label' => 'haute'],
            ['rpr_id' => 4, 'rpr_label' => 'critique'],
        ]);

        DB::table('tog_ref_type_notif')->insertOrIgnore([
            ['rtn_id' => 1, 'rtn_label' => 'mention'],
            ['rtn_id' => 2, 'rtn_label' => 'assignation'],
            ['rtn_id' => 3, 'rtn_label' => 'commentaire'],
            ['rtn_id' => 4, 'rtn_label' => 'invitation'],
        ]);

        DB::table('tog_ref_type_conv')->insertOrIgnore([
            ['rtc_id' => 1, 'rtc_label' => 'prive'],
            ['rtc_id' => 2, 'rtc_label' => 'groupe'],
        ]);

        DB::table('tog_ref_type_message')->insertOrIgnore([
            ['rtm_id' => 1, 'rtm_label' => 'texte'],
            ['rtm_id' => 2, 'rtm_label' => 'fichier'],
            ['rtm_id' => 3, 'rtm_label' => 'image'],
        ]);

        DB::table('tog_ref_statut_suggestion')->insertOrIgnore([
            ['rssu_id' => 1, 'rssu_label' => 'en_attente'],
            ['rssu_id' => 2, 'rssu_label' => 'en_etude'],
            ['rssu_id' => 3, 'rssu_label' => 'accepte'],
            ['rssu_id' => 4, 'rssu_label' => 'refuse'],
        ]);

        DB::table('tog_ref_statut_bug')->insertOrIgnore([
            ['rsb_id' => 1, 'rsb_label' => 'ouvert'],
            ['rsb_id' => 2, 'rsb_label' => 'en_cours'],
            ['rsb_id' => 3, 'rsb_label' => 'resolu'],
            ['rsb_id' => 4, 'rsb_label' => 'ferme'],
        ]);

        DB::table('tog_ref_type_activite')->insertOrIgnore([
            ['rta_id' => 1, 'rta_label' => 'tache_creee'],
            ['rta_id' => 2, 'rta_label' => 'tache_modifiee'],
            ['rta_id' => 3, 'rta_label' => 'tache_terminee'],
            ['rta_id' => 4, 'rta_label' => 'tache_assignee'],
            ['rta_id' => 5, 'rta_label' => 'commentaire_ajoute'],
            ['rta_id' => 6, 'rta_label' => 'membre_ajoute'],
            ['rta_id' => 7, 'rta_label' => 'membre_retire'],
            ['rta_id' => 8, 'rta_label' => 'projet_cree'],
            ['rta_id' => 9, 'rta_label' => 'projet_archive'],
            ['rta_id' => 10, 'rta_label' => 'sprint_demarre'],
            ['rta_id' => 11, 'rta_label' => 'sprint_termine'],
        ]);

        DB::table('tog_type_acces_projet')->insertOrIgnore([
            ['tap_id' => 1, 'tap_label' => 'prive'],
            ['tap_id' => 2, 'tap_label' => 'public'],
        ]);

        DB::table('tog_type_obj_notif')->insertOrIgnore([
            ['ton_id' => 1, 'ton_label' => 'la tâche', 'ton_label_en' => 'the task'],
            ['ton_id' => 2, 'ton_label' => 'le projet', 'ton_label_en' => 'the project'],
            ['ton_id' => 3, 'ton_label' => 'le sprint', 'ton_label_en' => 'the sprint'],
            ['ton_id' => 4, 'ton_label' => 'le commentaire', 'ton_label_en' => 'the comment'],
        ]);

        DB::table('tog_type_ressource')->insertOrIgnore([
            ['ttr_id' => 1, 'ttr_nom' => 'link', 'ttr_icon' => 'link'],
            ['ttr_id' => 2, 'ttr_nom' => 'GitHub', 'ttr_icon' => 'brand-github'],
            ['ttr_id' => 3, 'ttr_nom' => 'Figma', 'ttr_icon' => 'brand-figma'],
            ['ttr_id' => 4, 'ttr_nom' => 'Documentation', 'ttr_icon' => 'file-text'],
        ]);

        DB::table('stu_type_diagrams')->insertOrIgnore([
            ['std_id' => 1, 'std_label' => 'MCD', 'std_label_long' => 'Modèle Conceptuel de Données'],
            ['std_id' => 2, 'std_label' => 'UML', 'std_label_long' => 'Diagramme de Classes UML'],
        ]);

        DB::table('stu_role_diagrams')->insertOrIgnore([
            ['srd_id' => 1, 'srd_label' => 'proprietaire'],
            ['srd_id' => 2, 'srd_label' => 'editeur'],
            ['srd_id' => 3, 'srd_label' => 'lecteur'],
        ]);
    }
}
