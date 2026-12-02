<?php
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
if (method() !== 'POST') fail('Method not allowed', 405);
 
$in = json_in();
$email = strtolower(trim((string)($in['email'] ?? '')));
$pass  = (string)($in['password'] ?? '');
if ($email === '' || $pass === '') fail('Email and password are required');

$u = q('SELECT id, name, email, password_hash, role, team_id FROM users WHERE email = ?', [$email])->fetch();
if (!$u || !password_verify($pass, $u['password_hash'])) fail('Invalid email or password', 401);

session_regenerate_id(true);
$user = [
    'id' => (int)$u['id'], 'name' => $u['name'], 'email' => $u['email'],
    'role' => $u['role'], 'team_id' => int_or_null($u['team_id']),
];
$_SESSION['user'] = $user;
json_out($user);