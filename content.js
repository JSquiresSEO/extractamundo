let lastRightClickedElement = null; // Keep this if context menu functionality is retained

// Listen for the contextmenu event to capture the element that was right-clicked
document.addEventListener('contextmenu', function(event) {
  lastRightClickedElement = event.target;
  console.log("Context menu opened on element:", lastRightClickedElement);
}, true); // Use capturing phase to ensure this listener runs before others

// Function to clean links by removing fragment identifiers
function cleanLinks(links) {
  return links.map(link => {
    try {
      const url = new URL(link);
      url.hash = ''; // Remove the fragment identifier
      return url.toString();
    } catch (e) {
      console.error("Error parsing URL:", link, e);
      return link; // Return original link if parsing fails
    }
  });
}


chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.action === "extractLinksByXPath") {
    console.log("Received extractLinksByXPath message from popup script with XPath:", request.xpath);
    const xpath = request.xpath;
    const links = [];

    try {
      // Evaluate the XPath expression
      const result = document.evaluate(xpath, document, null, XPathResult.ANY_TYPE, null);
      let node = result.iterateNext();

      // Iterate through the found nodes
      while (node) {
        // If the found node is an 'a' tag, add its href
        if (node.tagName === 'A' && node.href) {
          links.push(node.href);
        } else if (node.nodeType === Node.ELEMENT_NODE) { // Check if it's an element node before querying children
          const aTags = node.querySelectorAll('a');
          aTags.forEach(tag => {
            if (tag.href) {
              links.push(tag.href);
            }
          });
        }
        node = result.iterateNext();
      }

      // Clean the extracted links before sending them back
      const cleanedLinks = cleanLinks(links);

      console.log("Extracted and cleaned links by XPath:", cleanedLinks);
      // Send the extracted links back to the popup script
      sendResponse({links: cleanedLinks});

    } catch (error) {
      console.error("Error evaluating XPath:", error);
      // Send an error message back to the popup
      sendResponse({links: [], error: "Error evaluating XPath: " + error.message});
    }
    // Indicate that the message listener will send a response asynchronously
    return true;

  } else if (request.action === "contextMenuClicked") {
    console.log("Received contextMenuClicked message from background script (webpage context menu).");
    // This action is triggered when the context menu is clicked on the webpage itself.
    // We can reuse the logic to extract and send cleaned links from the lastRightClickedElement.
    extractAndSendLinks();
    // return true; // Assuming extractAndSendLinks sends a message asynchronously

  } else if (request.action === "triggerExtractionFromLastClicked") {
    console.log("Received triggerExtractionFromLastClicked message from background script (from DevTools).");
    // This action is triggered from the DevTools context menu click via the background script.
    // We should also extract and send cleaned links from the lastRightClickedElement.
    extractAndSendLinks();
    // return true; // Assuming extractAndSendLinks sends a message asynchronously

  } else if (request.action === "extractLinks") {
     // This part is from the previous implementation for popup button click
     // It can be kept for backward compatibility if needed, but the primary
     // methods are now the context menu options and XPath input.
     console.log("Received extractLinks message (popup button). This functionality might be superseded.");
     sendResponse({links: [], error: "extractLinks action received, but div selection via click listener is removed."});
     // return true; // Indicate that the response is sent

  }

  // If none of the above actions matched, let the message pass through or handle as needed.
  // If you return true for every message, you must call sendResponse.
  // If you don't need to send a response for a specific message, don't return true.
  // For messages where we call sendResponse, we return true. For others, we don't.
});

// Keep this function if context menu functionality is retained
function extractAndSendLinks() {
  const links = [];
  let targetDiv = null;

  // Find the nearest ancestor div of the last right-clicked element
  if (lastRightClickedElement) {
    targetDiv = lastRightClickedElement.closest('div');
    console.log("Nearest ancestor div for extraction:", targetDiv);
  }

  if (targetDiv) {
    const aTags = targetDiv.querySelectorAll('a');
    aTags.forEach(tag => {
      if (tag.href) {
        links.push(tag.href);
      }
    });
    // Clean the extracted links before sending them back
    const cleanedLinks = cleanLinks(links);

    console.log("Extracted and cleaned links from context menu:", cleanedLinks);
    // Send the extracted links back to the background script
    // Note: This sends to background, which then sends to popup with action "displayExtractedLinks"
    chrome.runtime.sendMessage({action: "extractedLinks", links: cleanedLinks});

  } else {
    console.log("No ancestor div found for the last right-clicked element or no element captured.");
    // Send an empty links array and an error message if no div is found
    chrome.runtime.sendMessage({action: "extractedLinks", links: [], error: "No ancestor div found or no element captured."});
  }
}