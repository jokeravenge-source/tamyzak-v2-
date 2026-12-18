import SafariServices
import UIKit
import WebKit

@main
final class TamayzakApp: UIResponder, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Tamayzak", sessionRole: connectingSceneSession.role)
        configuration.delegateClass = TamayzakScene.self
        return configuration
    }
}

final class TamayzakScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = StudySiteController()
        self.window = window
        window.makeKeyAndVisible()
    }
}

private final class StudySiteController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let home = URL(string: "https://tamyzak.lovable.app/")!
    private let appHosts: Set<String> = ["tamyzak.lovable.app", "tamyazak.site", "www.tamyazak.site"]
    private let webView: WKWebView = {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.applicationNameForUserAgent = "Tamayzak-iOS/1.0"
        return WKWebView(frame: .zero, configuration: configuration)
    }()
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let offline = UIStackView()
    private var retryRequest: URLRequest?
    private var fileDestinations: [ObjectIdentifier: URL] = [:]

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.translatesAutoresizingMaskIntoConstraints = false
        spinner.translatesAutoresizingMaskIntoConstraints = false
        spinner.hidesWhenStopped = true
        view.addSubview(webView)
        view.addSubview(spinner)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: safe.topAnchor),
            webView.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            spinner.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
            spinner.centerYAnchor.constraint(equalTo: safe.centerYAnchor),
        ])

        let title = UILabel()
        title.text = "تعذّر فتح تميّزك"
        title.font = .preferredFont(forTextStyle: .title2)
        let details = UILabel()
        details.text = "تأكد من اتصالك بالإنترنت وحاول مرة ثانية."
        details.textColor = .secondaryLabel
        details.font = .preferredFont(forTextStyle: .body)
        for label in [title, details] {
            label.textAlignment = .center
            label.numberOfLines = 0
            label.adjustsFontForContentSizeCategory = true
        }

        let retry = UIButton(configuration: .filled(), primaryAction: UIAction(title: "حاول مرة ثانية") { [weak self] _ in
            guard let self else { return }
            self.load(self.retryRequest ?? URLRequest(url: self.home))
        })
        let safari = UIButton(configuration: .plain(), primaryAction: UIAction(title: "افتح تميّزك في Safari") { [weak self] _ in
            guard let self else { return }
            UIApplication.shared.open(self.home)
        })
        offline.axis = .vertical
        offline.spacing = 12
        offline.semanticContentAttribute = .forceRightToLeft
        offline.translatesAutoresizingMaskIntoConstraints = false
        offline.isHidden = true
        for item in [title, details, retry, safari] { offline.addArrangedSubview(item) }
        view.addSubview(offline)
        NSLayoutConstraint.activate([
            offline.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 28),
            offline.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -28),
            offline.centerYAnchor.constraint(equalTo: safe.centerYAnchor),
            retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
            safari.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
        ])
        load(URLRequest(url: home))
    }

    private func load(_ request: URLRequest) {
        retryRequest = request
        offline.isHidden = true
        webView.isHidden = false
        if webView.url == nil { spinner.startAnimating() }
        webView.load(request)
    }

    private func isAppURL(_ url: URL?) -> Bool {
        guard let url, url.scheme == "https", let host = url.host else { return false }
        return appHosts.contains(host.lowercased()) && (url.port == nil || url.port == 443)
    }

    private func openExternal(_ url: URL) {
        switch url.scheme?.lowercased() {
        case "https", "http":
            let browser = SFSafariViewController(url: url)
            browser.dismissButtonStyle = .close
            if presentedViewController == nil { present(browser, animated: true) }
        case "mailto", "tel", "tg":
            UIApplication.shared.open(url)
        default:
            break
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == "blob", isAppURL(webView.url) {
            decisionHandler(action.shouldPerformDownload ? .download : .allow)
            return
        }
        if isAppURL(url) {
            if action.shouldPerformDownload {
                decisionHandler(.download)
            } else if action.targetFrame == nil {
                decisionHandler(.cancel)
                load(action.request)
            } else {
                decisionHandler(.allow)
            }
            return
        }
        // Keep document embeds in their own frames. External top-level links
        // use the system browser, without access to the app's website data.
        if action.targetFrame?.isMainFrame == false,
           url.scheme == "https" || url.absoluteString == "about:blank" {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        openExternal(url)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let fileName = (suggestedFilename as NSString).lastPathComponent
        guard !fileName.isEmpty, ![".", "..", "/"].contains(fileName) else { completionHandler(nil); return }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let destination = folder.appendingPathComponent(fileName)
            fileDestinations[ObjectIdentifier(download)] = destination
            completionHandler(destination)
        } catch {
            completionHandler(nil)
        }
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = fileDestinations.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        if presentedViewController == nil { present(share, animated: true) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let file = fileDestinations.removeValue(forKey: ObjectIdentifier(download)) {
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: "تعذّر التحميل", message: "ارجع وحاول مرة ثانية.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "تمام", style: .default))
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        spinner.stopAnimating()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        spinner.stopAnimating()
        if let url = webView.url, isAppURL(url) { retryRequest = URLRequest(url: url) }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        showFailure(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        showFailure(error)
    }

    private func showFailure(_ error: Error) {
        let failure = error as NSError
        if (failure.domain == NSURLErrorDomain && failure.code == NSURLErrorCancelled)
            || (failure.domain == "WebKitErrorDomain" && failure.code == 102) { return }
        if let url = failure.userInfo[NSURLErrorFailingURLErrorKey] as? URL, isAppURL(url) {
            retryRequest = URLRequest(url: url)
        }
        spinner.stopAnimating()
        webView.isHidden = true
        offline.isHidden = false
    }
}
