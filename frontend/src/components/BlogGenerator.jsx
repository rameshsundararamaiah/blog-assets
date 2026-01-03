import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "./ui/card";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Loader2, ImageIcon, Download, RefreshCcw } from "lucide-react";
import { useToast } from "../hooks/use-toast";
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";
const API_URL = `${BACKEND_URL}/api`;

const BlogGenerator = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [formData, setFormData] = useState({
    title: "Top 10 Budget-Friendly Destinations to Visit in 2025",
    prompt: "Create a colorful, minimalistic flat illustration representing the topic: 'Top 10 Budget-Friendly Destinations to Visit in 2025'. Use travel-related shapes like globes, pins, maps, and abstract landscapes. No text, no logos, no people. Aspect ratio 16:9."
  });

  const handleGenerate = async () => {
    setLoading(true);
    // Simulate API call for now (Mock)
    try {
      // In real implementation, this will call the backend
      // await new Promise(resolve => setTimeout(resolve, 2000)); 
      // setGeneratedImage("https://placehold.co/600x400/png?text=Travel+Illustration"); 
      
      // Actual implementation preparation
      const response = await axios.post(`${API_URL}/generate-image`, {
        prompt: formData.prompt
      });
      
      if (response.data.image_base64) {
        setGeneratedImage(`data:image/png;base64,${response.data.image_base64}`);
        toast({
          title: "Success",
          description: "Image generated successfully!",
        });
      }
    } catch (error) {
      console.error("Generation failed", error);
      // For mock purposes, if backend fails (which it will since not implemented yet), 
      // we don't show the mock image to avoid confusion, or we can for the UI demo.
      // Let's rely on the real backend implementation next. 
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to generate image. Backend implementation required.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto py-10 px-4 max-w-4xl">
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Blog Asset Generator</h1>
          <p className="text-muted-foreground">
            Create stunning AI-generated illustrations for your blog posts in seconds.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Configuration</CardTitle>
                <CardDescription>Enter details to generate your blog asset</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Blog Title</Label>
                  <Input 
                    id="title" 
                    placeholder="Enter blog title" 
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="prompt">Image Prompt</Label>
                  <Textarea 
                    id="prompt" 
                    placeholder="Describe the image you want..." 
                    className="min-h-[150px]"
                    value={formData.prompt}
                    onChange={(e) => setFormData({...formData, prompt: e.target.value})}
                  />
                  <p className="text-xs text-muted-foreground">
                    Be specific about style, colors, and composition.
                  </p>
                </div>
              </CardContent>
              <CardFooter>
                <Button 
                  onClick={handleGenerate} 
                  disabled={loading} 
                  className="w-full"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="mr-2 h-4 w-4" />
                      Generate Image
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="h-full flex flex-col">
              <CardHeader>
                <CardTitle>Preview</CardTitle>
                <CardDescription>Your generated asset will appear here</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex items-center justify-center min-h-[300px] bg-muted/20 rounded-lg mx-6 mb-6 border-2 border-dashed">
                {generatedImage ? (
                  <div className="relative w-full h-full flex items-center justify-center group">
                    <img 
                      src={generatedImage} 
                      alt="Generated blog asset" 
                      className="max-w-full max-h-[400px] rounded-md shadow-sm object-contain"
                    />
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground p-6">
                    <ImageIcon className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    <p>No image generated yet</p>
                  </div>
                )}
              </CardContent>
              {generatedImage && (
                <CardFooter className="flex justify-between border-t pt-6">
                   <Button variant="outline" onClick={() => setGeneratedImage(null)}>
                    <RefreshCcw className="mr-2 h-4 w-4" />
                    Reset
                   </Button>
                   <Button asChild>
                    <a href={generatedImage} download="blog-asset.png">
                      <Download className="mr-2 h-4 w-4" />
                      Download
                    </a>
                   </Button>
                </CardFooter>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BlogGenerator;
