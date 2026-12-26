<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// EMLOG 2.6 stores publication time, not edit time. Only observe a successful
// save of a previously published article. Keep no article text in Storage.
final class ChirpyUpdates
{
    private const STORE = 'chirpy_edits';
    private static $before = [];

    private static function snapshot($id)
    {
        return Database::getInstance()->once_fetch_array("SELECT title,content,excerpt,cover FROM " .
            DB_PREFIX . "blog WHERE gid=" . (int)$id . " AND type='blog' AND hide='n' AND checked='y' AND date<=" . time());
    }

    public static function before($id)
    {
        self::$before = [];
        if ($id > 0 && ($row = self::snapshot($id))) self::$before[$id] = $row;
    }

    public static function after($id)
    {
        $old = self::$before[$id] ?? null;
        self::$before = [];
        if ($old && ($saved = self::snapshot($id)) && $old !== $saved) {
            Storage::getInstance(self::STORE)->setValue('edit_' . (int)$id, time(), 'number');
        }
    }

    public static function forget($id)
    {
        Storage::getInstance(self::STORE)->deleteName('edit_' . (int)$id);
    }

    public static function modified($id, $date, $provided)
    {
        $stored = (int)Storage::getInstance(self::STORE)->getValue('edit_' . (int)$id);
        return max($provided, $stored > $date && $stored <= time() ? $stored : 0);
    }

    public static function recent()
    {
        $db = Database::getInstance();
        $prefix = DB_PREFIX;
        $store = self::STORE;
        $now = time();
        $query = $db->query("SELECT b.gid,b.title,b.date FROM {$prefix}blog b
            LEFT JOIN {$prefix}storage s ON s.plugin='$store' AND s.name=CONCAT('edit_',b.gid)
            WHERE b.type='blog' AND b.hide='n' AND b.checked='y' AND b.date<=$now
            ORDER BY CASE WHEN CAST(s.value AS UNSIGNED) BETWEEN b.date AND $now
                THEN CAST(s.value AS UNSIGNED) ELSE b.date END DESC,b.gid DESC LIMIT 5");
        $recent = [];
        while ($row = $db->fetch_array($query)) $recent[] = ch_entry($row);
        return $recent;
    }
}
