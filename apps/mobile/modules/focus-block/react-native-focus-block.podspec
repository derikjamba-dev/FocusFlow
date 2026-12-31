require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-focus-block"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.license      = package["license"]
  s.authors      = { "FocusFlow" => "support@focusflow.app" }
  s.homepage     = "https://github.com/focusflow/focusflow"
  s.platforms    = { :ios => "15.1" }
  s.source       = { :git => "https://github.com/focusflow/focusflow.git", :tag => "#{s.version}" }
  s.source_files = "ios/**/*.{h,m,mm}"
  s.dependency "React-Core"
end
