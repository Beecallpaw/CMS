<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Import Storage Disk
    |--------------------------------------------------------------------------
    |
    | The filesystem disk where uploaded CSVs are stored before the queue worker
    | processes them. In distributed/production setups the web server and the
    | worker must share this disk (e.g. a cloud disk like "s3" or a mounted
    | volume), otherwise the worker won't find the uploaded file. Must be a disk
    | defined in config/filesystems.php.
    |
    */

    'disk' => env('IMPORT_DISK', 'local'),

];
