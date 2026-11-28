<?php
/**
 * Plugin Name: DataKip Analytics
 * Plugin URI: https://datakip.co.ke/
 * Description: Connect your WordPress website to DataKip, verify installation and enable consent-aware website analytics.
 * Version: 1.1.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: DataKip
 * Author URI: https://datakip.co.ke/
 * License: GPL-2.0-or-later
 * Text Domain: datakip-analytics
 */
if (!defined('ABSPATH')) exit;

function datakip_wp_valid_id($id) {
    return is_string($id) && preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/D', $id);
}
function datakip_wp_parse_code($code) {
    if (!is_string($code) || !preg_match('/^dk1\.([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.(\d{10})\.([A-Za-z0-9_-]{43})$/D', $code, $match)) return false;
    return array('id'=>$match[1], 'expires'=>(int)$match[2]);
}
function datakip_wp_settings() {
    $settings = get_option('datakip_wp_settings', array());
    if (!is_array($settings)) $settings = array();
    // Preserve valid tracking settings from the earlier PHP-only plugin.
    return wp_parse_args($settings, array(
        'id'=>get_option('datakip_site_id', ''),
        'code'=>'', 'consent'=>get_option('datakip_manual_consent','1')==='1' ? 'manual' : 'automatic',
        'audience'=>false, 'vitals'=>true, 'verified'=>'', 'status'=>'not_connected'
    ));
}
add_action('admin_menu', function() {
    add_options_page('DataKip Analytics', 'DataKip Analytics', 'manage_options', 'datakip-analytics', 'datakip_wp_page');
});
add_filter('plugin_action_links_' . plugin_basename(__FILE__), function($links) {
    array_unshift($links, '<a href="' . esc_url(admin_url('options-general.php?page=datakip-analytics')) . '">Settings</a>');
    return $links;
});
function datakip_wp_notice($message, $type='info') {
    set_transient('datakip_wp_notice_' . get_current_user_id(), array('message'=>$message,'type'=>$type), 60);
}
function datakip_wp_redirect() {
    wp_safe_redirect(admin_url('options-general.php?page=datakip-analytics'));
    exit;
}
add_action('admin_post_datakip_wp_save', function() {
    if (!current_user_can('manage_options')) wp_die('Access denied.', '', array('response'=>403));
    check_admin_referer('datakip_wp_save');
    $s = datakip_wp_settings();
    $code = isset($_POST['setup_code']) && is_string($_POST['setup_code']) ? trim(sanitize_text_field(wp_unslash($_POST['setup_code']))) : '';
    if ($code !== '') {
        $p = datakip_wp_parse_code($code);
        if (!$p || $p['expires'] <= time()) {
            datakip_wp_notice('Invalid or expired setup code. Generate a fresh code in DataKip.', 'error');
            datakip_wp_redirect();
        }
        if ($s['id'] !== $p['id']) {
            $s['verified']=''; $s['status']='pending';
        }
        $s['id']=$p['id']; $s['code']=$code;
    }
    $mode = isset($_POST['consent']) && is_string($_POST['consent']) ? sanitize_key(wp_unslash($_POST['consent'])) : 'manual';
    $s['consent'] = $mode === 'automatic' ? 'automatic' : 'manual';
    $s['audience'] = $s['consent']==='manual' && !empty($_POST['audience']);
    $s['vitals'] = !empty($_POST['vitals']);
    update_option('datakip_wp_settings', $s, false);
    datakip_wp_notice('Settings saved. Clear your page cache, then click Confirm website.', 'success');
    datakip_wp_redirect();
});
add_action('admin_post_datakip_wp_confirm', function() {
    if (!current_user_can('manage_options')) wp_die('Access denied.', '', array('response'=>403));
    check_admin_referer('datakip_wp_confirm');
    $s=datakip_wp_settings();
    $p=datakip_wp_parse_code($s['code']);
    if (!$p || $p['expires']<=time() || $p['id']!==$s['id']) {
        datakip_wp_notice('Generate a fresh setup code in DataKip and save it first.', 'error');
        datakip_wp_redirect();
    }
    $domain=wp_parse_url(home_url('/'), PHP_URL_HOST);
    if (!$domain) {
        datakip_wp_notice('Could not determine this WordPress website domain.', 'error');
        datakip_wp_redirect();
    }
    $response=wp_remote_post('https://datakip.co.ke/api/wordpress', array(
        'timeout'=>15, 'redirection'=>0, 'sslverify'=>true, 'limit_response_size'=>8192,
        'headers'=>array('Content-Type'=>'application/json','Accept'=>'application/json'),
        'body'=>wp_json_encode(array('action'=>'check','code'=>$s['code'],'domain'=>$domain))
    ));
    if (is_wp_error($response)) {
        datakip_wp_notice('Could not reach DataKip. Check the connection and try again.', 'error');
        datakip_wp_redirect();
    }
    $status=wp_remote_retrieve_response_code($response);
    $data=json_decode(wp_remote_retrieve_body($response), true);
    if ($status===200 && is_array($data) && !empty($data['ok']) && !empty($data['verified_at']) && is_string($data['verified_at'])) {
        $s['verified']=sanitize_text_field($data['verified_at']); $s['status']='verified';
        // Setup codes are temporary; discard after successful confirmation.
        $s['code']='';
        update_option('datakip_wp_settings',$s,false);
        datakip_wp_notice('Website verified successfully in DataKip. Tracking follows your consent settings.', 'success');
    } else {
        $msg=is_array($data) ? ($data['error'] ?? $data['message'] ?? '') : '';
        datakip_wp_notice(is_string($msg) && $msg!=='' ? sanitize_text_field($msg) : 'DataKip did not confirm the website. Try again.', 'error');
    }
    datakip_wp_redirect();
});
add_action('admin_post_datakip_wp_disconnect', function(){
    if (!current_user_can('manage_options')) wp_die('Access denied.', '', array('response'=>403));
    check_admin_referer('datakip_wp_disconnect');
    delete_option('datakip_wp_settings'); delete_option('datakip_site_id'); delete_option('datakip_manual_consent');
    datakip_wp_notice('DataKip tracking has been removed from this plugin. Clear your page cache. The website remains registered in DataKip.', 'success');
    datakip_wp_redirect();
});
function datakip_wp_page() {
    if (!current_user_can('manage_options')) return;
    $s=datakip_wp_settings(); $connected=datakip_wp_valid_id($s['id']);
    $p=datakip_wp_parse_code($s['code']); $has_code=$p && $p['expires']>time() && $p['id']===$s['id'];
    $notice=get_transient('datakip_wp_notice_'.get_current_user_id()); delete_transient('datakip_wp_notice_'.get_current_user_id());
    ?>
    <div class="wrap" style="max-width:840px">
      <h1 style="color:#17252A">DataKip Analytics</h1>
      <?php if (is_array($notice)): ?><div class="notice notice-<?php echo esc_attr(in_array($notice['type'],array('error','success','info'),true)?$notice['type']:'info'); ?> is-dismissible"><p><?php echo esc_html($notice['message']); ?></p></div><?php endif; ?>
      <div style="background:#DEF2F1;border:1px solid #BCDCD9;border-radius:10px;padding:20px;margin:16px 0">
        <h2 style="margin-top:0;color:#17252A">Website connection</h2>
        <p><strong>Status:</strong> <?php echo esc_html($s['verified']?'Verified (last confirmation)':($connected?'Awaiting confirmation':'Not connected')); ?></p>
        <p><strong>WordPress domain:</strong> <?php echo esc_html(wp_parse_url(home_url('/'),PHP_URL_HOST)); ?></p>
        <?php if ($connected): ?><p><strong>Website ID:</strong> <code><?php echo esc_html($s['id']); ?></code></p><?php endif; ?>
        <?php if ($s['verified']): ?><p><strong>Last confirmation (UTC):</strong> <?php echo esc_html($s['verified']); ?></p><?php endif; ?>
        <p><a href="https://datakip.co.ke/" target="_blank" rel="noopener noreferrer">Open DataKip dashboard</a></p>
      </div>
      <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" style="background:white;border:1px solid #D6E7E6;border-radius:10px;padding:20px;margin-bottom:16px">
        <input type="hidden" name="action" value="datakip_wp_save"><?php wp_nonce_field('datakip_wp_save'); ?>
        <h2 style="margin-top:0">1. Connect your website</h2>
        <p>In DataKip, add your website and open Settings &amp; install, then choose WordPress and generate a setup code. Paste it below. The code expires after 24 hours.</p>
        <label for="datakip-setup"><strong>DataKip setup code</strong></label><br>
        <input id="datakip-setup" name="setup_code" type="password" autocomplete="off" class="large-text" maxlength="180" placeholder="<?php echo esc_attr($has_code?'Code saved; leave blank to keep it':'Paste your setup code'); ?>" style="margin:6px 0 12px">
        <h2>2. Privacy and tracking</h2>
        <fieldset><legend class="screen-reader-text">Consent mode</legend>
          <p><label><input type="radio" name="consent" value="manual" <?php checked($s['consent'],'manual'); ?>> Wait for consent manager (recommended)</label></p>
          <p><label><input type="radio" name="consent" value="automatic" <?php checked($s['consent'],'automatic'); ?>> Automatic cookieless tracking only where permitted</label></p>
        </fieldset>
        <p>Manual mode requires your consent manager to call <code>window.datakip('consent', true)</code> after permission and <code>window.datakip('consent', false)</code> when withdrawn.</p>
        <p><label><input type="checkbox" name="audience" value="1" <?php checked($s['audience']); ?>> Enable consent-based browser and session measurement (manual mode only)</label></p>
        <p><label><input type="checkbox" name="vitals" value="1" <?php checked($s['vitals']); ?>> Collect Core Web Vitals when tracking is enabled</label></p>
        <p>Administrator visits are excluded. The plugin loads a script from datakip.co.ke and sends permitted aggregate events to DataKip. No phone numbers or form values are sent by the tracker.</p>
        <?php submit_button('Save settings'); ?>
      </form>
      <div style="background:white;border:1px solid #D6E7E6;border-radius:10px;padding:20px;margin-bottom:16px">
        <h2 style="margin-top:0">3. Confirm website</h2>
        <p>Clear your WordPress page cache and CDN cache, then confirm. DataKip will independently check the public HTTPS homepage for the installed script. DNS is not required.</p>
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>"><input type="hidden" name="action" value="datakip_wp_confirm"><?php wp_nonce_field('datakip_wp_confirm'); ?><button type="submit" class="button button-primary" <?php disabled(!$has_code); ?>>Confirm website</button></form>
        <?php if (!$has_code): ?><p>To run a new confirmation, generate and save a fresh setup code.</p><?php endif; ?>
      </div>
      <?php if ($connected): ?><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>"><input type="hidden" name="action" value="datakip_wp_disconnect"><?php wp_nonce_field('datakip_wp_disconnect'); ?><button class="button" type="submit">Disconnect and remove tracking</button></form><?php endif; ?>
    </div>
    <?php
}
add_action('wp_head', function() {
    if (is_admin() || current_user_can('manage_options') || is_feed()) return;
    $s=datakip_wp_settings(); if (!datakip_wp_valid_id($s['id'])) return;
    $mode=$s['consent']==='automatic'?'automatic':'manual';
    $audience=$mode==='manual'&&!empty($s['audience'])?'consent':'off';
    $vitals=!empty($s['vitals'])?'on':'off';
    printf('<script defer data-website-id="%s" data-consent="%s" data-audience="%s" data-vitals="%s" src="https://datakip.co.ke/js/script.js"></script>'."\n",esc_attr($s['id']),esc_attr($mode),esc_attr($audience),esc_attr($vitals));
}, 20);
