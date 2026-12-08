<?php
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';
$user = require_login();
$m = method();

if ($m === 'GET') {
    $rows = q("SELECT id, actor_name, actor_role, action, page_name, entity_type, entity_id, snapshot, created_at, restored_at, permanently_deleted_at
               FROM history ORDER BY created_at DESC, id DESC")->fetchAll();
    foreach ($rows as &$row) {
        $row['snapshot'] = json_decode($row['snapshot'], true) ?: [];
        if ($user['role'] === 'manager') {
            $teamId=(int)$user['team_id']; $s=$row['snapshot']; $belongs=false;
            if ($row['entity_type']==='team') $belongs=(int)$row['entity_id']===$teamId;
            elseif ($row['entity_type']==='player') $belongs=(int)($s['team_id']??0)===$teamId;
            elseif ($row['entity_type']==='fixture') $belongs=in_array($teamId,[(int)($s['home_team_id']??0),(int)($s['away_team_id']??0)],true);
            elseif ($row['entity_type']==='result') {
                $home=(int)($s['home_team_id']??0); $away=(int)($s['away_team_id']??0);
                if (!$home && !empty($s['fixture_id'])) {
                    $fixture=q('SELECT home_team_id,away_team_id FROM fixtures WHERE id=?',[(int)$s['fixture_id']])->fetch();
                    if ($fixture) { $home=(int)$fixture['home_team_id']; $away=(int)$fixture['away_team_id']; }
                }
                $belongs=in_array($teamId,[$home,$away],true);
            }
            if (!$belongs) continue;
        }
        $filtered[]=$row;
    }
    unset($row);
    $rows=$filtered??[];
    json_out(['data'=>$rows]);
}

if ($m === 'POST') {
    require_role('admin');
    $in=json_in(); $hid=int_or_null($in['id'] ?? null); $action=(string)($in['action'] ?? '');
    if (!$hid || !in_array($action,['restore','permanent'],true)) fail('Invalid history action');
    $h=q('SELECT * FROM history WHERE id=? AND action=\'Archive/Delete\'',[$hid])->fetch();
    if (!$h || $h['restored_at'] || $h['permanently_deleted_at']) fail('This archived item is no longer available',409);
    $data=json_decode($h['snapshot'],true) ?: []; $table=['team'=>'teams','fixture'=>'fixtures','result'=>'results','player'=>'players'][$h['entity_type']] ?? null;
    if (!$table) fail('Invalid archived item');
    if ($action==='restore') {
        $exists=q("SELECT id FROM $table WHERE id=?",[(int)$h['entity_id']])->fetch();
        if (!$exists) fail('The archived item no longer exists',404);
        if ($h['entity_type']==='fixture') {
            if ((int)q('SELECT COUNT(*) FROM teams WHERE id IN (?,?) AND archived_at IS NULL',[(int)$data['home_team_id'],(int)$data['away_team_id']])->fetchColumn()!==2) fail('Restore the teams first',409);
            rule_once_per_round((int)$data['round'],(int)$h['entity_id'],(int)$data['home_team_id'],(int)$data['away_team_id']);
            rule_pair_meets_once((int)$h['entity_id'],(int)$data['home_team_id'],(int)$data['away_team_id']);
        }
        if ($h['entity_type']==='result' && q('SELECT id FROM results WHERE fixture_id=? AND archived_at IS NULL AND id<>?',[(int)$data['fixture_id'],(int)$h['entity_id']])->fetch()) fail('This fixture already has an active result',409);
        q("UPDATE $table SET archived_at=NULL WHERE id=?",[(int)$h['entity_id']]);
        if ($h['entity_type']==='fixture') q('UPDATE fixtures SET status=? WHERE id=?',[(string)($data['status'] ?? 'scheduled'),(int)$h['entity_id']]);
        q('UPDATE history SET restored_at=NOW() WHERE id=?',[$hid]);
        log_history($user,'Restore',$h['page_name'],$h['entity_type'],(int)$h['entity_id'],$data);
    } else {
        if ($h['entity_type']==='team') q('DELETE FROM teams WHERE id=?',[(int)$h['entity_id']]);
        elseif ($h['entity_type']==='fixture') q('DELETE FROM fixtures WHERE id=?',[(int)$h['entity_id']]);
        elseif ($h['entity_type']==='result') {
            $fixtureId=(int)($data['fixture_id'] ?? 0);
            q('DELETE FROM results WHERE id=?',[(int)$h['entity_id']]);
            if ($fixtureId) {
                $done=(int)q("SELECT COUNT(*) FROM results WHERE fixture_id=? AND archived_at IS NULL AND status='confirmed'",[$fixtureId])->fetchColumn()>0;
                q("UPDATE fixtures SET status=? WHERE id=? AND status<>'cancelled'",[$done?'completed':'scheduled',$fixtureId]);
            }
        } else q('DELETE FROM players WHERE id=?',[(int)$h['entity_id']]);
        q('UPDATE history SET permanently_deleted_at=NOW() WHERE id=?',[$hid]);
    }
    json_out(['ok'=>true]);
}
fail('Method not allowed',405);
