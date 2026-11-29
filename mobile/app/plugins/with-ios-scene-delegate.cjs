const { withInfoPlist } = require("expo/config-plugins");

// Expo SDK 58's Swift template exports @objc(SceneDelegate), not a module-qualified class.
module.exports = function withIosSceneDelegate(config) {
  return withInfoPlist(config, (next) => {
    const scenes =
      next.modResults.UIApplicationSceneManifest?.UISceneConfigurations
        ?.UIWindowSceneSessionRoleApplication;
    if (Array.isArray(scenes)) {
      for (const scene of scenes) {
        if (
          scene?.UISceneConfigurationName === "Default Configuration" &&
          scene.UISceneDelegateClassName === "$(PRODUCT_MODULE_NAME).SceneDelegate"
        ) {
          scene.UISceneDelegateClassName = "SceneDelegate";
        }
      }
    }
    return next;
  });
};
