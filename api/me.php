<?php
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
json_out(['user' => current_user()]); 