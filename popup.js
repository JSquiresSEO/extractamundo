document.addEventListener('DOMContentLoaded', function() {
  const xpathInput = document.getElementById('xpath-input');
  const getLinksButton = document.getElementById('get-links-button');
  const exportButton = document.getElementById('export-button');
  const linksContainer = document.getElementById('links-container');
  const copyButton = document.getElementById('copy-button'); // Get the new copy button
  const removeFragglesButton = document.getElementById('remove-fraggles-button'); // Get the new button


  // Initially disable the export, copy, and remove fraggles buttons
  exportButton.disabled = true;
  exportButton.textContent = 'No links to export';
  copyButton.disabled = true;
  copyButton.textContent = 'No links to copy';
  removeFragglesButton.disabled = true;
  removeFragglesButton.textContent = 'No links to clean';


  let currentExtractedLinks = []; // To store links for export and copy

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


  getLinksButton.addEventListener('click', function() {
    const xpath = xpathInput.value.trim();
    if (!xpath) {
      linksContainer.textContent = 'Please enter an XPath.';
      exportButton.disabled = true;
      exportButton.textContent = 'No links to export';
      copyButton.disabled = true;
      copyButton.textContent = 'No links to copy';
      removeFragglesButton.disabled = true;
      removeFragglesButton.textContent = 'No links to clean';
      return;
    }

    linksContainer.textContent = 'Extracting links...';
    exportButton.disabled = true;
    exportButton.textContent = 'Extracting...';
    copyButton.disabled = true;
    copyButton.textContent = 'Extracting...';
    removeFragglesButton.disabled = true;
    removeFragglesButton.textContent = 'Extracting...';


    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      if (tabs.length === 0) {
        linksContainer.textContent = 'Error: No active tab found.';
        exportButton.disabled = true;
        exportButton.textContent = 'Error';
        copyButton.disabled = true;
        copyButton.textContent = 'Error';
        removeFragglesButton.disabled = true;
        removeFragglesButton.textContent = 'Error';
        return;
      }
      const tabId = tabs[0].id;

      chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: (xpath) => {
          // This function runs in the content script's isolated world
          const links = [];
          try {
            const result = document.evaluate(xpath, document, null, XPathResult.ANY_TYPE, null);
            let node = result.iterateNext();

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
            return { links: links }; // Return the result
          } catch (error) {
            console.error("Error evaluating XPath:", error);
            return { links: [], error: "Error evaluating XPath: " + error.message }; // Return error
          }
        },
        args: [xpath] // Pass the xpath as an argument to the executed function
      }, (results) => {
        if (chrome.runtime.lastError) {
          console.error("Script execution failed:", chrome.runtime.lastError.message);
          linksContainer.textContent = 'Script execution failed: ' + chrome.runtime.lastError.message;
          exportButton.disabled = true;
          exportButton.textContent = 'Error';
          copyButton.disabled = true;
          copyButton.textContent = 'Error';
          removeFragglesButton.disabled = true;
          removeFragglesButton.textContent = 'Error';
          currentExtractedLinks = [];
          return;
        }

        // Process the results from the executed script
        if (results && results[0] && results[0].result) {
          const response = results[0].result;
          if (response.links) {
            linksContainer.innerHTML = ''; // Clear previous links
            currentExtractedLinks = response.links; // Store the received links

            if (response.links.length > 0) {
              currentExtractedLinks.forEach(link => {
                const linkElement = document.createElement('p');
                linkElement.textContent = link;
                linksContainer.appendChild(linkElement);
              });
              exportButton.disabled = false;
              exportButton.textContent = 'Export Links';
              copyButton.disabled = false; // Enable copy button
              copyButton.textContent = 'Copy Links to Clipboard'; // Update copy button text
              removeFragglesButton.disabled = false; // Enable remove fraggles button
              removeFragglesButton.textContent = 'Remove Fraggles'; // Update remove fraggles button text

            } else {
              linksContainer.textContent = 'No links found for the given XPath.';
              exportButton.disabled = true;
              exportButton.textContent = 'No links to export';
              copyButton.disabled = true;
              copyButton.textContent = 'No links to copy';
              removeFragglesButton.disabled = true;
              removeFragglesButton.textContent = 'No links to clean';
            }
          } else {
            linksContainer.textContent = response.error || 'An unknown error occurred during extraction.';
            exportButton.disabled = true;
            exportButton.textContent = 'No links to export';
            copyButton.disabled = true;
            copyButton.textContent = 'No links to copy';
            removeFragglesButton.disabled = true;
            removeFragglesButton.textContent = 'Error';
            currentExtractedLinks = [];
          }
        } else {
           linksContainer.textContent = 'Could not get results from script execution.';
           exportButton.disabled = true;
           exportButton.textContent = 'Error';
           copyButton.disabled = true;
           copyButton.textContent = 'Error';
           removeFragglesButton.disabled = true;
           removeFragglesButton.textContent = 'Error';
           currentExtractedLinks = [];
        }
      });
    });
  });

  exportButton.addEventListener('click', function() {
    if (currentExtractedLinks.length > 0) {
      // Generate and download CSV using the stored links
      let csvContent = "Links\n";
      currentExtractedLinks.forEach(link => {
        csvContent += `${link}\n`;
      });

      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = 'extracted_links.csv';
      document.body.appendChild(a);
      a.click();

      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
    } else {
      console.log("No links available to export.");
      // Optionally update UI to indicate no links to export
    }
  });

  // Add event listener for the copy button
  copyButton.addEventListener('click', function() {
    if (currentExtractedLinks.length > 0) {
      const linksString = currentExtractedLinks.join(', ');
      navigator.clipboard.writeText(linksString).then(() => {
        // Optional: Provide user feedback that links were copied
        copyButton.textContent = 'Copied!';
        setTimeout(() => {
          copyButton.textContent = 'Copy Links to Clipboard';
        }, 2000); // Reset button text after 2 seconds
      }).catch(err => {
        console.error('Failed to copy links to clipboard:', err);
        copyButton.textContent = 'Copy Failed';
        setTimeout(() => {
          copyButton.textContent = 'Copy Links to Clipboard';
        }, 2000); // Reset button text after 2 seconds
      });
    } else {
      console.log("No links available to copy.");
    }
  });

  // Add event listener for the "Remove Fraggles" button
  removeFragglesButton.addEventListener('click', function() {
    if (currentExtractedLinks.length > 0) {
      // Clean the currently stored links
      currentExtractedLinks = cleanLinks(currentExtractedLinks);

      // Update the display in the links container with the cleaned links
      linksContainer.innerHTML = ''; // Clear previous links
      currentExtractedLinks.forEach(link => {
        const linkElement = document.createElement('p');
        linkElement.textContent = link;
        linksContainer.appendChild(linkElement);
      });

      // Update button states
      exportButton.disabled = false;
      exportButton.textContent = 'Export Links';
      copyButton.disabled = false;
      copyButton.textContent = 'Copy Links to Clipboard';
      removeFragglesButton.disabled = true; // Disable after cleaning
      removeFragglesButton.textContent = 'Fraggles Removed';


    } else {
      console.log("No links available to clean.");
      // Optionally update UI
      linksContainer.textContent = 'No links to clean.';
      removeFragglesButton.disabled = true;
      removeFragglesButton.textContent = 'No links to clean';
    }
  });


  // Listen for messages from the background script (for context menu functionality)
  // Clean these links before displaying them as well.
  chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.action === "displayExtractedLinks") {
      console.log("Popup received displayExtractedLinks message:", request.links);
      // Clean the extracted links after receiving them
      currentExtractedLinks = cleanLinks(request.links || []); // Use empty array if links are null/undefined

      linksContainer.innerHTML = ''; // Clear previous links


      if (currentExtractedLinks.length > 0) {
        currentExtractedLinks.forEach(link => {
          const linkElement = document.createElement('p');
          linkElement.textContent = link;
          linksContainer.appendChild(linkElement);
        });
        exportButton.disabled = false;
        exportButton.textContent = 'Export Links';
        copyButton.disabled = false; // Enable copy button
        copyButton.textContent = 'Copy Links to Clipboard'; // Update copy button text
        removeFragglesButton.disabled = false; // Enable remove fraggles button
        removeFragglesButton.textContent = 'Remove Fraggles'; // Update remove fraggles button text
      } else {
        linksContainer.textContent = request.error || 'No links found.';
        exportButton.disabled = true;
        exportButton.textContent = 'No links to export';
        copyButton.disabled = true;
        copyButton.textContent = 'No links to copy';
        removeFragglesButton.disabled = true;
        removeFragglesButton.textContent = 'No links to clean';
      }
    }
    // This listener doesn't need to send a response back
  });
});