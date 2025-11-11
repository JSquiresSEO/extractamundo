chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "extractamundo_page",
    title: "Extractamundo",
    contexts: ["all"] // Context menu for the webpage
  });
});

// Listen for context menu clicks from the webpage
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "extractamundo_page") {
    // Send a message to the content script to trigger link extraction
    chrome.tabs.sendMessage(tab.id, {action: "contextMenuClicked"});
  }
});

// Listen for messages from the content script (extracted links)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "extractedLinks") {
    console.log("Background script received extracted links:", request.links);
    // Forward these links to the popup.
    chrome.runtime.sendMessage({action: "displayExtractedLinks", links: request.links, error: request.error});
  } else if (request.action === "extractLinksFromDevTools") {
    // Received message from devtools script.
    console.log("Background script received extractLinksFromDevTools message. Triggering content script execution.");

    // Use chrome.scripting.executeScript to run a function in the content script's context
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      if (tabs.length > 0) {
        const tabId = tabs[0].id;
        chrome.scripting.executeScript({
          target: { tabId: tabId },
          func: () => {
            // This function runs in the content script's isolated world.
            // We call the extractAndSendLinks function defined in content.js
            if (typeof extractAndSendLinks === 'function') {
              extractAndSendLinks();
            } else {
              console.error("extractAndSendLinks function not found in content script.");
              chrome.runtime.sendMessage({action: "extractionError", error: "Content script function not found."});
            }
          }
        }, (results) => {
          if (chrome.runtime.lastError) {
            console.error("Script execution failed:", chrome.runtime.lastError.message);
            chrome.runtime.sendMessage({action: "extractionError", error: "Script execution failed."});
          } else {
             console.log("Script executed successfully.", results);
             // The extractAndSendLinks function already sends a message back
             // with the extracted links, so no need to process results here
          }
        });
      } else {
        console.error("Could not find active tab to execute script.");
        chrome.runtime.sendMessage({action: "extractionError", error: "Could not find active tab."});
      }
    });
  }
});