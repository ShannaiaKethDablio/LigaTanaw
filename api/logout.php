<?php
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
$_SESSION = [];
session_destroy(); 
json_out(['ok' => true]);