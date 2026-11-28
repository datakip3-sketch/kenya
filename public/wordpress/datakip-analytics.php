<?php
/**
 * Plugin Name: DataKip Analytics
 * Description: Adds the privacy-friendly DataKip tracking script to your WordPress site.
 * Version: 1.0.0
 */
if (!defined('ABSPATH')) exit;
add_action('admin_init', function () {
 register_setting('datakip', 'datakip_site_id', array('sanitize_callback'=>function($v){return preg_match('/^[a-f0-9-]{36}$/i', $v) ? $v : ''; }));
 register_setting('datakip', 'datakip_manual_consent', array('sanitize_callback'=>function($v){return $v ? '1' : '0'; }));
});
add_action('admin_menu', function () { add_options_page('DataKip Analytics','DataKip Analytics','manage_options','datakip',function(){ ?>
 <div class="wrap"><h1>DataKip Analytics</h1><form method="post" action="options.php"><?php settings_fields('datakip'); ?>
 <p><label>Website ID <input name="datakip_site_id" value="<?php echo esc_attr(get_option('datakip_site_id')); ?>" /></label></p>
 <p><label><input type="checkbox" name="datakip_manual_consent" value="1" <?php checked(get_option('datakip_manual_consent','1'),'1'); ?> /> Require consent via JavaScript (recommended)</label></p>
 <p>If enabled, configure your consent manager to call window.datakip('consent',true) after consent and false when withdrawn. Admin visits are excluded.</p><?php submit_button(); ?></form></div><?php }); });
add_action('wp_head', function(){ if(is_admin()||current_user_can('manage_options'))return; $id=get_option('datakip_site_id'); if(!is_string($id)||!preg_match('/^[a-f0-9-]{36}$/i',$id))return; $mode=get_option('datakip_manual_consent','1')==='1'?'manual':'automatic'; echo '<script defer data-website-id="'.esc_attr($id).'" data-consent="'.esc_attr($mode).'" src="https://datakip.co.ke/js/script.js"></script>'."\n"; });
