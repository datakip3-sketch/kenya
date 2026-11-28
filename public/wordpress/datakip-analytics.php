<?php
/**
 * Plugin Name: DataKip Analytics
 * Plugin URI: https://kenya.hcode.site/
 * Description: Connect your WordPress website to DataKip, verify installation and enable automatic cookieless website analytics where permitted.
 * Version: 1.5.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: DataKip
 * Author URI: https://kenya.hcode.site/
 * License: GPL-2.0-or-later
 * Text Domain: datakip-analytics
 */
if (!defined('ABSPATH')) exit;

function datakip_wp_valid_id($id) {
    return is_string($id) && preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/D', $id);
}
function datakip_wp_settings() {
    $settings = get_option('datakip_wp_settings', array());
    if (!is_array($settings)) $settings = array();
    // Preserve valid tracking settings from the earlier PHP-only plugin.
    return wp_parse_args($settings, array(
        'id'=>get_option('datakip_site_id', ''),
        'code'=>'', 'consent'=>get_option('datakip_manual_consent','0')==='1' ? 'manual' : 'automatic',
        'audience'=>false, 'include_admin'=>false, 'vitals'=>true, 'verified'=>'', 'status'=>'not_connected'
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
    $id = isset($_POST['website_id']) && is_string($_POST['website_id']) ? strtolower(trim(sanitize_text_field(wp_unslash($_POST['website_id'])))) : '';
    if (!datakip_wp_valid_id($id)) {
        datakip_wp_notice('Enter the website ID from your DataKip dashboard.', 'error');
        datakip_wp_redirect();
    }
    if ($s['id'] !== $id) { $s['verified']=''; $s['status']='pending'; }
    $s['id']=$id; $s['code']='';
    $mode = isset($_POST['consent']) && is_string($_POST['consent']) ? sanitize_key(wp_unslash($_POST['consent'])) : $s['consent'];
    $s['consent'] = $mode === 'automatic' ? 'automatic' : 'manual';
    $s['audience'] = $s['consent']==='manual' && !empty($_POST['audience']);
    $s['vitals'] = !empty($_POST['vitals']);
    $s['include_admin'] = !empty($_POST['include_admin']);
    update_option('datakip_wp_settings', $s, false);
    datakip_wp_notice('Settings saved. Clear your page cache, visit your public website, and return to DataKip to check the connection.', 'success');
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
    $notice=get_transient('datakip_wp_notice_'.get_current_user_id()); delete_transient('datakip_wp_notice_'.get_current_user_id());
    ?>
    <div class="wrap" style="max-width:840px">
      <h1 style="color:#17252A">DataKip Analytics</h1>
      <?php if (is_array($notice)): ?><div class="notice notice-<?php echo esc_attr(in_array($notice['type'],array('error','success','info'),true)?$notice['type']:'info'); ?> is-dismissible"><p><?php echo esc_html($notice['message']); ?></p></div><?php endif; ?>
      <div style="background:#DEF2F1;border:1px solid #BCDCD9;border-radius:10px;padding:20px;margin:16px 0">
        <h2 style="margin-top:0;color:#17252A">Website connection</h2>
        <p><strong>Status:</strong> <?php echo esc_html($connected?'Tracking configured - check DataKip for live status':'Not connected'); ?></p>
        <p><strong>WordPress domain:</strong> <?php echo esc_html(wp_parse_url(home_url('/'),PHP_URL_HOST)); ?></p>
        <?php if ($connected): ?><p><strong>Website ID:</strong> <code><?php echo esc_html($s['id']); ?></code></p><?php endif; ?>
        <p><a href="https://kenya.hcode.site/" target="_blank" rel="noopener noreferrer">Open DataKip dashboard</a></p>
      </div>
      <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" style="background:white;border:1px solid #D6E7E6;border-radius:10px;padding:20px;margin-bottom:16px">
        <input type="hidden" name="action" value="datakip_wp_save"><?php wp_nonce_field('datakip_wp_save'); ?>
        <h2 style="margin-top:0">1. Connect your website</h2>
        <p>Add your website in DataKip, open Settings &amp; install, choose WordPress and copy its website ID. Paste it below.</p>
        <label for="datakip-website-id"><strong>DataKip website ID</strong></label><br>
        <input id="datakip-website-id" name="website_id" type="text" autocomplete="off" class="large-text" maxlength="36" required value="<?php echo esc_attr($connected?$s['id']:''); ?>" placeholder="Paste the website ID from DataKip" style="margin:6px 0 12px">
        <h2>2. Traffic measurement</h2>
        <fieldset><legend class="screen-reader-text">Consent mode</legend>
          <p><label><input type="radio" name="consent" value="automatic" <?php checked($s['consent'],'automatic'); ?>> Automatic cookieless tracking (where permitted)</label></p>
          <p><label><input type="radio" name="consent" value="manual" <?php checked($s['consent'],'manual'); ?>> Wait for my existing consent manager</label></p>
        </fieldset>
        <p>Automatic mode records aggregate traffic without visitor cookies or browser IDs. Use manual mode wherever prior consent is required. For manual integration, call <code>window.datakip('consent', true)</code> only after permission and <code>window.datakip('consent', false)</code> on withdrawal.</p>
        <p><label><input type="checkbox" name="audience" value="1" <?php checked($s['audience']); ?>> Enable consent-based browser and session measurement (manual mode only)</label></p>
        <p><label><input type="checkbox" name="vitals" value="1" <?php checked($s['vitals']); ?>> Collect Core Web Vitals when tracking is enabled</label></p>
        <p><label><input type="checkbox" name="include_admin" value="1" <?php checked($s['include_admin']); ?>> Include my own logged-in front-end visits for testing</label></p>
        <p>The plugin loads a script from kenya.hcode.site and sends permitted aggregate events to DataKip. No phone numbers or form values are sent by the tracker.</p>
        <?php submit_button('Save settings'); ?>
      </form>
      <div style="background:white;border:1px solid #D6E7E6;border-radius:10px;padding:20px;margin-bottom:16px">
        <h2 style="margin-top:0">3. Visit your website and check DataKip</h2>
        <p>Clear WordPress and CDN caches. Open the public homepage, then return to DataKip. Use a private window if logged-in visits are excluded. Honor any applicable consent requirements. The dashboard checks the connection automatically and shows the first recorded pageview.</p>
        <p><a class="button button-primary" href="https://kenya.hcode.site/" target="_blank" rel="noopener noreferrer">Check connection in DataKip</a></p>
      </div>
      <?php if ($connected): ?><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>"><input type="hidden" name="action" value="datakip_wp_disconnect"><?php wp_nonce_field('datakip_wp_disconnect'); ?><button class="button" type="submit">Disconnect and remove tracking</button></form><?php endif; ?>
    </div>
    <?php
}
add_action('wp_head', function() {
    if (is_admin() || is_feed()) return;
    $s=datakip_wp_settings(); if (!datakip_wp_valid_id($s['id'])) return;
    if (current_user_can('manage_options') && empty($s['include_admin'])) return;
    $mode=$s['consent']==='automatic'?'automatic':'manual';
    $audience=$mode==='manual'&&!empty($s['audience'])?'consent':'off';
    $vitals=!empty($s['vitals'])?'on':'off';
    $domain = strtolower((string)wp_parse_url(home_url('/'),PHP_URL_HOST));
    if (!$domain) return;
    printf('<script defer data-domain="%s" data-website-id="%s" data-consent="%s" data-audience="%s" data-vitals="%s" src="https://kenya.hcode.site/js/script.js?v=1.5.0"></script>'."\n",esc_attr($domain),esc_attr($s['id']),esc_attr($mode),esc_attr($audience),esc_attr($vitals));
}, 20);

// Public, read-only installation evidence. The values come only from the
// administrator-saved option and the configured WordPress home URL.
add_action('rest_api_init', function() {
    register_rest_route('datakip/v1', '/connection', array(
        'methods' => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function() {
            $s = datakip_wp_settings();
            $domain = strtolower((string)wp_parse_url(home_url('/'), PHP_URL_HOST));
            if (!datakip_wp_valid_id($s['id']) || !$domain) {
                return new WP_Error('datakip_not_connected', 'DataKip is not configured.', array('status'=>404));
            }
            $response = new WP_REST_Response(array(
                'protocol'=>'datakip-connection-v1',
                'website_id'=>$s['id'],
                'domain'=>$domain
            ), 200);
            $response->header('Cache-Control', 'no-store, max-age=0');
            return $response;
        }
    ));
});
