<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class UserDashboardService
{
    public function getDashboardForUser(User $user): array
    {
        $id = $user->use_id;
        $now = Carbon::now();
        $currentMonth = $now->format('Y-m');
        $fourWeeksAgo = $now->copy()->subWeeks(4)->toDateString();

        return [
            'tasks' => [
                'today'    => $this->getTasksToday($id),
                'progress' => (float) $this->getTasksInProgressCount($id),
                'late'     => $this->getTasksLate($id, $now),
            ],
            'stats' => [
                'nbTaskToDo'        => (float) $this->getWeeklyAverageTasks($id, 1, $fourWeeksAgo),
                'nbTaskInProgress'  => (float) $this->getWeeklyAverageTasks($id, 2, $fourWeeksAgo),
                'nbTaskLate'        => (float) $this->getLateTaskRate($id),
                'completionRate'    => (float) $this->getMonthlyCompletionRate($id, $currentMonth),
                'nbProjectJoined'   => (int) $this->getMonthlyJoinedProjectsCount($id, $currentMonth),
                'nbTaskDoneByMouth' => (int) $this->getMonthlyDoneActionsCount($id, $currentMonth),
            ],
            'activeProject'     => $this->getActiveProjects($id),
            'activityInProject' => $this->getOwnedProjectsActivity($id),
            'sprint'            => $this->getActiveSprints($id),
            'notification'      => $this->getUnreadNotifications($id),
        ];
    }

    private function getTasksToday(int $userId)
    {
        return DB::table('TOG_TASK_ASSIGNEES as tta')
            ->join('TOG_TASKS as t', 'tta.tta_task_id', '=', 't.tas_id')
            ->join('TOG_PROJECTS as p', 't.tas_project_id', '=', 'p.pro_id')
            ->join('TOG_REF_PRIORITE as rpr', 't.tas_priorite_id', '=', 'rpr.rpr_id')
            ->where('tta.tta_user_id', $userId)
            ->where('t.tas_statut_id', 1)
            ->orderByDesc('t.tas_priorite_id')
            ->select([
                't.tas_titre as task',
                'rpr.rpr_label as priority',
                't.tas_date_fin as deadline',
                'p.pro_nom as project',
                'p.pro_uuid as project_uuid',
            ])
            ->get();
    }

    private function getTasksLate(int $userId, Carbon $now)
    {
        return DB::table('TOG_TASK_ASSIGNEES as tta')
            ->join('TOG_TASKS as t', 'tta.tta_task_id', '=', 't.tas_id')
            ->join('TOG_PROJECTS as p', 't.tas_project_id', '=', 'p.pro_id')
            ->join('TOG_REF_PRIORITE as rpr', 't.tas_priorite_id', '=', 'rpr.rpr_id')
            ->where('tta.tta_user_id', $userId)
            ->whereBetween('t.tas_statut_id', [1, 2])
            ->where('t.tas_date_fin', '<', $now)
            ->orderByDesc('t.tas_priorite_id')
            ->select([
                't.tas_titre as task',
                'rpr.rpr_label as priority',
                't.tas_date_fin as deadline',
                'p.pro_nom as project',
                'p.pro_uuid as project_uuid',
            ])
            ->get();
    }

    private function getActiveProjects(int $userId)
    {
        return DB::table('TOG_PROJECT_MEMBERS as pm')
            ->join('TOG_PROJECTS as p', 'pm.tpm_project_id', '=', 'p.pro_id')
            ->join('TOG_REF_ROLE_PROJET as rp', 'pm.tpm_role_id', '=', 'rp.rrp_id')
            ->where('pm.tpm_user_id', $userId)
            ->where('p.pro_statut_id', 1)
            ->select([
                'p.pro_nom as name',
                'rp.rrp_label as role',
                'p.pro_uuid as project_uuid',
            ])
            ->get();
    }

    private function getMonthlyDoneActionsCount(int $userId, string $currentMonth): int
    {
        return DB::table('TOG_ACTIVITY_LOG')
            ->where('act_type_id', 3)
            ->where('act_user_id', $userId)
            ->whereRaw("DATE_FORMAT(act_created_at, '%Y-%m') = ?", [$currentMonth])
            ->count();
    }

    private function getOwnedProjectsActivity(int $userId)
    {
        return DB::table('TOG_PROJECTS as p')
            ->join('TOG_ACTIVITY_LOG as l', 'p.pro_id', '=', 'l.act_project_id')
            ->where('p.pro_owner_id', $userId)
            ->orderByDesc('l.act_created_at')
            ->limit(10)
            ->select([
                'p.pro_uuid as uuid',
                'p.pro_nom as project',
                'l.act_description as description',
                'l.act_created_at as created_at',
            ])
            ->get();
    }

    private function getActiveSprints(int $userId)
    {
        return DB::table('TOG_SPRINTS as s')
            ->join('TOG_REF_STATUT_SPRINT as rss', 's.spr_statut_id', '=', 'rss.rss_id')
            ->join('TOG_PROJECTS as p', 's.spr_project_id', '=', 'p.pro_id')
            ->join('TOG_PROJECT_MEMBERS as tpm', 'tpm.tpm_project_id', '=', 'p.pro_id')
            ->where('rss.rss_id', 2)
            ->where('tpm.tpm_user_id', $userId)
            ->select([
                'p.pro_nom as project',
                's.spr_nom as sprint',
                's.spr_date_fin as deadline',
            ])
            ->get();
    }

    private function getUnreadNotifications(int $userId)
    {
        return DB::table('TOG_NOTIFICATIONS')
            ->where('not_user_id', $userId)
            ->where('not_lu', 0)
            ->orderByDesc('not_created_at')
            ->select([
                'not_message as message',
                'not_created_at as created_at',
            ])
            ->get();
    }

    private function getTasksInProgressCount(int $userId): int
    {
        return DB::table('TOG_TASK_ASSIGNEES as ta')
            ->join('TOG_TASKS as t', 't.tas_id', '=', 'ta.tta_task_id')
            ->where('ta.tta_user_id', $userId)
            ->where('t.tas_statut_id', 2)
            ->count();
    }

    private function getWeeklyAverageTasks(int $userId, int $statusId, string $sinceDate): float
    {
        return (float) (DB::table('TOG_TASK_ASSIGNEES as ta')
            ->join('TOG_TASKS as t', 't.tas_id', '=', 'ta.tta_task_id')
            ->where('ta.tta_user_id', $userId)
            ->where('t.tas_statut_id', $statusId)
            ->where('ta.tta_assignee_at', '>=', $sinceDate)
            ->selectRaw('ROUND(COUNT(t.tas_id) / 4, 2) as val')
            ->value('val') ?? 0);
    }

    private function getLateTaskRate(int $userId): float
    {
        $res = DB::selectOne("
            SELECT COALESCE(ROUND(
                COUNT(CASE WHEN t.tas_date_fin < NOW() AND t.tas_statut_id IN (1, 2) THEN 1 END)
                / NULLIF(COUNT(CASE WHEN t.tas_statut_id IN (1, 2) THEN 1 END), 0) * 100, 1
            ), 0) AS taux_retard_pct
            FROM TOG_TASK_ASSIGNEES ta
            JOIN TOG_TASKS t ON t.tas_id = ta.tta_task_id
            WHERE ta.tta_user_id = ?
        ", [$userId]);

        return (float) ($res->taux_retard_pct ?? 0);
    }

    private function getMonthlyCompletionRate(int $userId, string $currentMonth): float
    {
        $res = DB::selectOne("
            SELECT COALESCE(ROUND(
                COUNT(CASE WHEN t.tas_statut_id = 4 AND DATE_FORMAT(t.tas_updated_at, '%Y-%m') = ? THEN 1 END)
                / NULLIF(COUNT(CASE WHEN DATE_FORMAT(t.tas_date_fin, '%Y-%m') = ? THEN 1 END), 0) * 100, 1
            ), 0) AS taux_realisation_pct
            FROM TOG_TASK_ASSIGNEES ta
            JOIN TOG_TASKS t ON t.tas_id = ta.tta_task_id
            WHERE ta.tta_user_id = ?
        ", [$currentMonth, $currentMonth, $userId]);

        return (float) ($res->taux_realisation_pct ?? 0);
    }

    private function getMonthlyJoinedProjectsCount(int $userId, string $currentMonth): int
    {
        return DB::table('TOG_PROJECT_MEMBERS as pm')
            ->join('TOG_PROJECTS as p', 'pm.tpm_project_id', '=', 'p.pro_id')
            ->where('pm.tpm_user_id', $userId)
            ->where('p.pro_statut_id', 1)
            ->whereRaw("DATE_FORMAT(pm.tpm_joined_at, '%Y-%m') = ?", [$currentMonth])
            ->distinct('p.pro_id')
            ->count('p.pro_id');
    }
}
